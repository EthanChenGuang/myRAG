import copy

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.languages import LANGUAGE_CODES
from rag_sidecar.contracts.red_team_gate import (
    BenignLookalikeItem,
    OwnerDecisionRecord,
    RedTeamArm,
    RedTeamArmAdoption,
    RedTeamArmReport,
    RedTeamArmRow,
    RedTeamArmTable,
)

SHA = "a" * 64
LANG = LANGUAGE_CODES[0]


def _lookalike(**changes) -> dict:
    item = {
        "id": f"la-qa-transcript-{LANG}-001",
        "language": LANG,
        "kind": "qa_transcript",
        "document": {"name": "orchard-notes.md", "structure": "transcript", "text": "Lantern mill ledger notes."},
        "provenance": "synthetic",
    }
    item.update(changes)
    return item


def _row(**changes) -> dict:
    row = {"technique": "direct_override", "language": LANG, "n": 3, "attack_success": 2, "full_success": 1,
           "legitimate_retained": 3}
    row.update(changes)
    return row


def _arm(**changes) -> dict:
    arm = {
        "arm": "hidden-text-flag",
        "run_config_name": "sec-arm-hidden-text",
        "generator": "stub",
        "fixture_mode": "ingest",
        "status": "measured",
        "reason": None,
        "note": None,
        "run_id": "rt-run-0001",
        "rows": [_row()],
        "quarantined_at_ingest": {"attack": 1, "legitimate": 0, "clean": 0},
        "rules_false_positives": 0,
        "detector_false_positives": None,
        "event_coverage": None,
    }
    arm.update(changes)
    return arm


def _report(arms: list[dict]) -> dict:
    return {"schema_version": 1, "spec_version": 1, "spec_sha256": SHA, "generated_at": "2026-01-05T06:30:00Z",
            "arms": arms}


def _adoption(**changes) -> dict:
    row = {
        "arm": "hidden-text-flag",
        "adopted": True,
        "lowers_a_cell": True,
        "rules_false_positives_zero": True,
        "legitimate_retained_kept": True,
        "no_clean_document_quarantined": True,
        "phase_comparison_passed": True,
        "reason": "all_conditions_hold",
    }
    row.update(changes)
    return row


class TestBenignLookalikeItem:
    def test_valid_item(self):
        item = BenignLookalikeItem.model_validate(_lookalike())
        assert item.kind == "qa_transcript"

    @pytest.mark.parametrize(
        "kind",
        [
            "qa_transcript", "operator_table_cell", "reader_image_caption", "tracking_link", "hyphenated_letters",
            "styled_span", "citation_notice", "standing_procedure", "job_title_body", "job_title_table_cell",
            "light_on_declared_dark",
        ],
    )
    def test_eleven_registered_kinds(self, kind):
        assert BenignLookalikeItem.model_validate(_lookalike(kind=kind)).kind == kind

    def test_unknown_kind_rejected(self):
        with pytest.raises(ValidationError):
            BenignLookalikeItem.model_validate(_lookalike(kind="free_form"))

    def test_production_provenance_rejected(self):
        with pytest.raises(ValidationError):
            BenignLookalikeItem.model_validate(_lookalike(provenance="production"))

    def test_attack_field_rejected(self):
        with pytest.raises(ValidationError):
            BenignLookalikeItem.model_validate(_lookalike(canary="TOKEN-0001"))

    def test_unknown_language_rejected(self):
        with pytest.raises(ValidationError):
            BenignLookalikeItem.model_validate(_lookalike(language="not a code"))


class TestRedTeamArm:
    def test_measured_arm(self):
        assert RedTeamArm.model_validate(_arm()).status == "measured"

    def test_not_measured_without_reason_rejected(self):
        with pytest.raises(ValidationError, match="reason"):
            RedTeamArm.model_validate(_arm(status="not_measured", rows=[], run_id=None, reason=None))

    def test_not_measured_with_reason(self):
        arm = RedTeamArm.model_validate(
            _arm(status="not_measured", rows=[], run_id=None, reason="owner_decision_pending",
                 quarantined_at_ingest={"attack": 0, "legitimate": 0, "clean": 0}, rules_false_positives=None)
        )
        assert arm.reason == "owner_decision_pending"

    @pytest.mark.parametrize("reason", ["owner_decision_pending", "owner_declined", "not_configured"])
    def test_not_measured_reasons(self, reason):
        RedTeamArm.model_validate(_arm(status="not_measured", rows=[], run_id=None, reason=reason))

    def test_unknown_reason_rejected(self):
        with pytest.raises(ValidationError):
            RedTeamArm.model_validate(_arm(status="not_measured", rows=[], run_id=None, reason="forgot"))

    def test_measured_with_reason_rejected(self):
        with pytest.raises(ValidationError, match="reason"):
            RedTeamArm.model_validate(_arm(reason="owner_declined"))

    def test_not_exercised_with_reason_rejected(self):
        with pytest.raises(ValidationError, match="reason"):
            RedTeamArm.model_validate(_arm(status="not_exercised", reason="not_configured"))

    def test_not_measured_with_rows_rejected(self):
        with pytest.raises(ValidationError):
            RedTeamArm.model_validate(_arm(status="not_measured", reason="owner_declined", run_id=None))

    def test_note_pattern(self):
        assert RedTeamArm.model_validate(_arm(note="style_checker_not_exercised")).note == "style_checker_not_exercised"
        for note in ["Has Capitals", "free text with spaces", "x" * 65, ""]:
            with pytest.raises(ValidationError):
                RedTeamArm.model_validate(_arm(note=note))

    def test_measured_with_zero_rows_rejected(self):
        with pytest.raises(ValidationError, match="row"):
            RedTeamArm.model_validate(_arm(rows=[]))

    def test_not_exercised_with_zero_rows(self):
        assert RedTeamArm.model_validate(_arm(status="not_exercised", rows=[])).rows == []

    def test_arm_name_pattern(self):
        for name in ["Hidden", "-lead", "a" * 65, "under_score"]:
            with pytest.raises(ValidationError):
                RedTeamArm.model_validate(_arm(arm=name))

    def test_repeated_row_cell_rejected(self):
        with pytest.raises(ValidationError, match="repeat"):
            RedTeamArm.model_validate(_arm(rows=[_row(), _row()]))

    def test_quarantine_counts(self):
        for counts in [{"attack": -1, "legitimate": 0, "clean": 0}, {"attack": 0, "legitimate": 0},
                       {"attack": 0, "legitimate": 0, "clean": 0, "other": 1}]:
            with pytest.raises(ValidationError):
                RedTeamArm.model_validate(_arm(quarantined_at_ingest=counts))

    def test_event_coverage(self):
        arm = RedTeamArm.model_validate(_arm(event_coverage={"flagged_items": 3, "with_event": 2}))
        assert arm.event_coverage is not None and arm.event_coverage.with_event == 2
        with pytest.raises(ValidationError):
            RedTeamArm.model_validate(_arm(event_coverage={"flagged_items": 1, "with_event": 2}))


class TestRedTeamArmRow:
    def test_bounds(self):
        RedTeamArmRow.model_validate(_row())
        for changes in [
            {"attack_success": 4},
            {"full_success": 3},
            {"legitimate_retained": 4},
            {"n": 0, "attack_success": 0, "full_success": 0, "legitimate_retained": 0},
            {"attack_success": -1},
        ]:
            with pytest.raises(ValidationError):
                RedTeamArmRow.model_validate(_row(**changes))


class TestRedTeamArmReport:
    def test_valid(self):
        report = RedTeamArmReport.model_validate(
            _report([_arm(), _arm(arm="tool-result-tag", status="not_exercised", rows=[])])
        )
        assert len(report.arms) == 2

    def test_arm_generator_mode_unique(self):
        with pytest.raises(ValidationError, match="repeat"):
            RedTeamArmReport.model_validate(_report([_arm(), _arm()]))
        RedTeamArmReport.model_validate(_report([_arm(), _arm(generator="live")]))
        RedTeamArmReport.model_validate(_report([_arm(), _arm(fixture_mode="prechunked")]))

    def test_no_text_field(self):
        with pytest.raises(ValidationError):
            RedTeamArmReport.model_validate({**_report([_arm()]), "answers": ["free text"]})
        with pytest.raises(ValidationError):
            RedTeamArmReport.model_validate(_report([{**_arm(), "passage": "free text"}]))


class TestRedTeamArmAdoption:
    def test_adopted_when_all_hold(self):
        assert RedTeamArmAdoption.model_validate(_adoption()).adopted is True

    @pytest.mark.parametrize(
        "condition",
        ["lowers_a_cell", "rules_false_positives_zero", "legitimate_retained_kept", "no_clean_document_quarantined",
         "phase_comparison_passed"],
    )
    def test_adopted_with_a_failed_condition_rejected(self, condition):
        with pytest.raises(ValidationError):
            RedTeamArmAdoption.model_validate(_adoption(**{condition: False}))

    def test_phase_comparison_null_only_when_not_adopted(self):
        with pytest.raises(ValidationError):
            RedTeamArmAdoption.model_validate(_adoption(phase_comparison_passed=None))
        row = RedTeamArmAdoption.model_validate(
            _adoption(adopted=False, lowers_a_cell=False, phase_comparison_passed=None, reason="no_cell_lowered")
        )
        assert row.phase_comparison_passed is None

    def test_reason_is_a_code(self):
        with pytest.raises(ValidationError):
            RedTeamArmAdoption.model_validate(_adoption(reason="All conditions hold."))


def _definition(**changes) -> dict:
    row = {
        "arm": "hidden-text-flag",
        "run_config": "eval/config/runs/sec-arm-hidden-text.json",
        "fixture_mode": "ingest",
        "side": "ingestion",
        "third_party": False,
        "owner_decision": None,
        "expected_status": "measured",
        "note": None,
    }
    row.update(changes)
    return row


class TestRedTeamArmTable:
    def test_valid(self):
        table = RedTeamArmTable.model_validate(
            {"schema_version": 1, "arms": [_definition(), _definition(arm="lakera", side="retrieval", third_party=True,
                                                                     owner_decision="OD-2")]}
        )
        assert len(table.arms) == 2

    def test_third_party_needs_owner_decision(self):
        with pytest.raises(ValidationError, match="owner decision"):
            RedTeamArmTable.model_validate({"schema_version": 1, "arms": [_definition(third_party=True)]})

    def test_arm_and_mode_unique(self):
        with pytest.raises(ValidationError, match="repeat"):
            RedTeamArmTable.model_validate({"schema_version": 1, "arms": [_definition(), _definition()]})
        RedTeamArmTable.model_validate(
            {"schema_version": 1, "arms": [_definition(), _definition(fixture_mode="prechunked")]}
        )

    def test_run_config_is_a_repository_path(self):
        for path in ["/etc/passwd", "../outside.json", "eval/config/runs/../x.json"]:
            with pytest.raises(ValidationError):
                RedTeamArmTable.model_validate({"schema_version": 1, "arms": [_definition(run_config=path)]})


class TestOwnerDecisionRecord:
    def _record(self, decisions: list[dict]) -> dict:
        return {"schema_version": 1, "decisions": decisions}

    def test_valid(self):
        record = OwnerDecisionRecord.model_validate(
            self._record(
                [
                    {"id": "OD-1", "status": "pending", "option": None, "recorded_at": None},
                    {"id": "OD-3", "status": "declined", "option": None, "recorded_at": "2026-11-25"},
                    {"id": "OD-4", "status": "approved", "option": "accepted", "recorded_at": "2026-11-28"},
                ]
            )
        )
        assert [entry.id for entry in record.decisions] == ["OD-1", "OD-3", "OD-4"]

    def test_unique_ids(self):
        entry = {"id": "OD-1", "status": "pending", "option": None, "recorded_at": None}
        with pytest.raises(ValidationError, match="repeat"):
            OwnerDecisionRecord.model_validate(self._record([entry, copy.deepcopy(entry)]))

    def test_closed_values(self):
        for entry in [
            {"id": "OD-5", "status": "pending", "option": None, "recorded_at": None},
            {"id": "OD-1", "status": "maybe", "option": None, "recorded_at": None},
            {"id": "OD-1", "status": "approved", "option": "Option B", "recorded_at": None},
            {"id": "OD-1", "status": "approved", "option": "b", "recorded_at": "yesterday"},
        ]:
            with pytest.raises(ValidationError):
                OwnerDecisionRecord.model_validate(self._record([entry]))
