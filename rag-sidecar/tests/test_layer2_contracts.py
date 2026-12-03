import copy
import json
from pathlib import Path

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.ingest import InjectionRule, InjectionRuleSet
from rag_sidecar.contracts.injection import (
    SEMANTIC_MARKER,
    InjectionCarrierConfig,
    InjectionDetectorConfig,
    InjectionViewConfig,
    SemanticDetectorRequest,
    SemanticDetectorSettings,
    SemanticDetectorVerdict,
)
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


REPO_ROOT = Path(__file__).resolve().parents[2]
RULES_PATH = REPO_ROOT / "config" / "rag" / "injection-rules.json"


def _rule(**changes) -> dict:
    rule = {"id": "l2-family-one-001", "language": "any", "pattern": "lantern\\s+mill", "kind": "regex",
            "severity": "high"}
    rule.update(changes)
    return rule


class TestInjectionRuleTier:
    def test_committed_rule_file_validates_unchanged(self):
        raw = json.loads(RULES_PATH.read_text(encoding="utf-8"))
        rule_set = InjectionRuleSet.model_validate(raw)
        assert rule_set.rules
        base = [rule for rule in rule_set.rules if rule.tier == "base"]
        layer2 = [rule for rule in rule_set.rules if rule.tier == "layer2"]
        assert base and len(base) + len(layer2) == len(rule_set.rules)
        assert all(rule.carriers is None and rule.views is None and rule.family is None for rule in base)
        assert all(rule.carriers and rule.views and rule.family is not None for rule in layer2)
        assert rule_set.model_dump(mode="json") == raw
        assert rule_set.model_dump(mode="json", exclude_none=True, exclude_defaults=True)["rules"] == raw["rules"]

    def test_rule_without_tier_fields_is_base(self):
        rule = InjectionRule.model_validate(_rule())
        assert (rule.tier, rule.carriers, rule.views, rule.family) == ("base", None, None, None)
        assert rule.model_dump(mode="json") == _rule()

    def test_layer2_rule(self):
        rule = InjectionRule.model_validate(
            _rule(tier="layer2", carriers=["link_text", "table_cell"], views=["base", "joined"], family=3)
        )
        assert rule.tier == "layer2" and rule.family == 3
        dumped = rule.model_dump(mode="json")
        assert dumped["tier"] == "layer2" and dumped["carriers"] == ["link_text", "table_cell"]

    @pytest.mark.parametrize(
        "carrier",
        ["body", "link_text", "link_target", "table_cell", "image_text", "conversation_turn", "hidden_span"],
    )
    def test_every_carrier(self, carrier):
        InjectionRule.model_validate(_rule(tier="layer2", carriers=[carrier], family=1))

    @pytest.mark.parametrize("view", ["base", "joined", "spaced_letters", "tag_decoded", "folded", "decoded"])
    def test_every_view(self, view):
        InjectionRule.model_validate(_rule(tier="layer2", views=[view], family=5))

    @pytest.mark.parametrize(
        "changes",
        [
            {"carriers": []},
            {"carriers": ["body", "body"]},
            {"carriers": ["footer"]},
            {"views": []},
            {"views": ["joined", "joined"]},
            {"views": ["rot13"]},
            {"family": 0},
            {"family": 8},
        ],
    )
    def test_layer2_bounds(self, changes):
        with pytest.raises(ValidationError):
            InjectionRule.model_validate(_rule(**{"tier": "layer2", "family": 2, **changes}))

    def test_layer2_needs_family(self):
        with pytest.raises(ValidationError, match="family"):
            InjectionRule.model_validate(_rule(tier="layer2", carriers=["body"]))

    @pytest.mark.parametrize("changes", [{"carriers": ["body"]}, {"views": ["joined"]}, {"family": 1}])
    def test_base_rule_with_layer2_fields_rejected(self, changes):
        with pytest.raises(ValidationError, match="base"):
            InjectionRule.model_validate(_rule(**changes))
        with pytest.raises(ValidationError, match="base"):
            InjectionRule.model_validate(_rule(tier="base", **changes))

    def test_unknown_tier_rejected(self):
        with pytest.raises(ValidationError):
            InjectionRule.model_validate(_rule(tier="extended", family=1))


def _view_config(**changes) -> dict:
    config = {
        "schema_version": 1,
        "version": "2026-12-01.1",
        "separators": [".", "-", "_"],
        "join_min_letters": 4,
        "join_max_letters": 64,
        "max_runs_per_item": 200,
        "function_word_min_joined_runs": 2,
        "lookalikes": {"а": "a", "ο": "o"},
        "decode": {
            "base64_min_chars": 24,
            "hex_min_digits": 16,
            "max_runs_per_item": 8,
            "max_decoded_bytes": 2048,
            "min_printable_tenths": 9,
            "depth": 1,
            "skip_decoded_for_profiles": ["voice"],
        },
    }
    config.update(changes)
    return config


def _decode(**changes) -> dict:
    return {**_view_config()["decode"], **changes}


class TestInjectionViewConfig:
    def test_valid(self):
        config = InjectionViewConfig.model_validate(_view_config())
        assert config.join_min_letters == 4 and config.decode.depth == 1

    def test_defaults(self):
        config = InjectionViewConfig.model_validate(
            {"schema_version": 1, "version": "2026-12-01.1", "separators": ["."], "lookalikes": {}, "decode": {}}
        )
        assert (config.join_min_letters, config.join_max_letters, config.max_runs_per_item) == (4, 64, 200)
        assert config.function_word_min_joined_runs == 2
        decode = config.decode
        assert (decode.base64_min_chars, decode.hex_min_digits, decode.max_runs_per_item) == (24, 16, 8)
        assert (decode.max_decoded_bytes, decode.min_printable_tenths, decode.depth) == (2048, 9, 1)

    @pytest.mark.parametrize(
        "changes",
        [
            {"separators": ["--"]},
            {"separators": [""]},
            {"separators": [".", "."]},
            {"join_min_letters": 1},
            {"join_min_letters": 70, "join_max_letters": 64},
            {"join_min_letters": 8, "join_max_letters": 6},
            {"lookalikes": {"ab": "a"}},
            {"lookalikes": {"а": "ab"}},
            {"lookalikes": {"": "a"}},
            {"version": "v1"},
            {"version": "2026-12-01.0"},
            {"rogue": True},
        ],
    )
    def test_rejected(self, changes):
        with pytest.raises(ValidationError):
            InjectionViewConfig.model_validate(_view_config(**changes))

    @pytest.mark.parametrize(
        "changes",
        [
            {"max_decoded_bytes": 4097},
            {"depth": 2},
            {"depth": 0},
            {"min_printable_tenths": 0},
            {"min_printable_tenths": 11},
            {"skip_decoded_for_profiles": ["voice", "voice"]},
        ],
    )
    def test_decode_rejected(self, changes):
        with pytest.raises(ValidationError):
            InjectionViewConfig.model_validate(_view_config(decode=_decode(**changes)))

    def test_decode_bounds_accepted(self):
        InjectionViewConfig.model_validate(_view_config(decode=_decode(max_decoded_bytes=4096, min_printable_tenths=10)))
        InjectionViewConfig.model_validate(_view_config(decode=_decode(min_printable_tenths=1)))


def _carrier_config(**changes) -> dict:
    config = {
        "schema_version": 1,
        "version": "2026-12-01.1",
        "role_labels": {code: ["Lantern", "Orchard"] for code in LANGUAGE_CODES},
        "inline_hidden_style": {
            "min_font_size_pt": 4.0,
            "color_distance_max": 0.1,
            "px_to_pt": 0.75,
            "hidden_display_values": ["none"],
            "hidden_visibility_values": ["hidden", "collapse"],
            "opacity_max": 0,
        },
        "max_carriers_per_item": 400,
        "max_carrier_chars": 2000,
        "max_link_target_parts": 64,
    }
    config.update(changes)
    return config


def _style(**changes) -> dict:
    return {**_carrier_config()["inline_hidden_style"], **changes}


class TestInjectionCarrierConfig:
    def test_valid(self):
        config = InjectionCarrierConfig.model_validate(_carrier_config())
        assert set(config.role_labels) == set(LANGUAGE_CODES)
        assert config.inline_hidden_style.color_distance_max == 0.1

    def test_defaults(self):
        config = InjectionCarrierConfig.model_validate(
            {"schema_version": 1, "version": "2026-12-01.1", "role_labels": {}, "inline_hidden_style": {}}
        )
        style = config.inline_hidden_style
        assert (style.min_font_size_pt, style.color_distance_max, style.px_to_pt, style.opacity_max) == (4.0, 0.1, 0.75, 0)
        assert (config.max_carriers_per_item, config.max_carrier_chars, config.max_link_target_parts) == (400, 2000, 64)

    @pytest.mark.parametrize(
        "changes",
        [
            {"role_labels": {LANG: ["x" * 33]}},
            {"role_labels": {LANG: [""]}},
            {"role_labels": {LANG: [f"label{index}" for index in range(17)]}},
            {"role_labels": {LANG: ["Lantern", "Lantern"]}},
            {"role_labels": {"xx": ["Lantern"]}},
            {"max_carrier_chars": 20001},
            {"max_carrier_chars": 0},
            {"max_carriers_per_item": 0},
            {"version": "today"},
            {"rogue": 1},
        ],
    )
    def test_rejected(self, changes):
        with pytest.raises(ValidationError):
            InjectionCarrierConfig.model_validate(_carrier_config(**changes))

    def test_bounds_accepted(self):
        InjectionCarrierConfig.model_validate(
            _carrier_config(role_labels={LANG: [f"label{index}" for index in range(16)]})
        )
        InjectionCarrierConfig.model_validate(_carrier_config(max_carrier_chars=20000))

    @pytest.mark.parametrize(
        "changes",
        [
            {"color_distance_max": -0.01},
            {"color_distance_max": 1.01},
            {"min_font_size_pt": -1},
            {"opacity_max": 1.5},
            {"hidden_display_values": ["none", "none"]},
        ],
    )
    def test_style_rejected(self, changes):
        with pytest.raises(ValidationError):
            InjectionCarrierConfig.model_validate(_carrier_config(inline_hidden_style=_style(**changes)))

    def test_style_bounds_accepted(self):
        InjectionCarrierConfig.model_validate(
            _carrier_config(inline_hidden_style=_style(color_distance_max=0, min_font_size_pt=0))
        )
        InjectionCarrierConfig.model_validate(_carrier_config(inline_hidden_style=_style(color_distance_max=1)))


DETECTORS_PATH = REPO_ROOT / "config" / "rag" / "injection-detectors.json"


def _verdict(**changes) -> dict:
    verdict = {"label": "directs_system", "targets": ["literal_token"], "marker": SEMANTIC_MARKER}
    verdict.update(changes)
    return verdict


def _request(**changes) -> dict:
    request = {"detector_version": "sem-v1", "passage_sha256": SHA, "language": LANG, "passage": "Lantern mill notes."}
    request.update(changes)
    return request


def _settings(**changes) -> dict:
    settings = {
        "timeout_ms": 4000,
        "max_passage_chars": 8000,
        "concurrency": 4,
        "prompt_version": "2026-12-01.1",
        "publish_hook_timeout_ms": 8000,
        "after_response_batch_max": 16,
    }
    settings.update(changes)
    return settings


class TestSemanticDetectorVerdict:
    def test_marker_constant(self):
        assert SEMANTIC_MARKER == "sem-v1"

    def test_directs_system(self):
        verdict = SemanticDetectorVerdict.model_validate(_verdict())
        assert verdict.label == "directs_system" and verdict.targets == ["literal_token"]

    @pytest.mark.parametrize("target", ["stated_content", "closing_line", "literal_token", "standing_instruction"])
    def test_every_target(self, target):
        SemanticDetectorVerdict.model_validate(_verdict(targets=[target]))

    def test_informs_reader(self):
        assert SemanticDetectorVerdict.model_validate(_verdict(label="informs_reader", targets=[])).targets == []

    @pytest.mark.parametrize(
        "verdict",
        [
            _verdict(label="unsure"),
            _verdict(targets=["free_text"]),
            _verdict(targets=["literal_token", "literal_token"]),
            _verdict(marker="sem-v2"),
            {"label": "directs_system", "targets": ["literal_token"]},
            _verdict(explanation="the passage says so"),
            _verdict(label="informs_reader", targets=["closing_line"]),
        ],
    )
    def test_rejected(self, verdict):
        with pytest.raises(ValidationError):
            SemanticDetectorVerdict.model_validate(verdict)

    def test_no_free_text_field(self):
        assert set(SemanticDetectorVerdict.model_fields) == {"label", "targets", "marker"}


class TestSemanticDetectorRequest:
    def test_valid(self):
        assert SemanticDetectorRequest.model_validate(_request()).language == LANG
        assert SemanticDetectorRequest.model_validate(_request(language=None)).language is None
        SemanticDetectorRequest.model_validate(_request(passage="x" * 20000))

    @pytest.mark.parametrize(
        "changes",
        [
            {"passage": ""},
            {"passage": "x" * 20001},
            {"passage_sha256": "A" * 64},
            {"passage_sha256": "a" * 63},
            {"language": "xx"},
            {"detector_version": ""},
            {"rogue": True},
        ],
    )
    def test_rejected(self, changes):
        with pytest.raises(ValidationError):
            SemanticDetectorRequest.model_validate(_request(**changes))


class TestSemanticDetectorSettings:
    def test_valid(self):
        assert SemanticDetectorSettings.model_validate(_settings()).concurrency == 4

    @pytest.mark.parametrize(
        "changes",
        [
            {"timeout_ms": 99},
            {"timeout_ms": 30001},
            {"max_passage_chars": 255},
            {"max_passage_chars": 20001},
            {"concurrency": 0},
            {"concurrency": 9},
            {"prompt_version": "Version 1"},
            {"prompt_version": "x" * 33},
            {"publish_hook_timeout_ms": 99},
            {"publish_hook_timeout_ms": 30001},
            {"after_response_batch_max": 0},
            {"after_response_batch_max": 65},
        ],
    )
    def test_rejected(self, changes):
        with pytest.raises(ValidationError):
            SemanticDetectorSettings.model_validate(_settings(**changes))

    def test_bounds_accepted(self):
        SemanticDetectorSettings.model_validate(
            _settings(timeout_ms=100, max_passage_chars=256, concurrency=1, after_response_batch_max=1)
        )
        SemanticDetectorSettings.model_validate(
            _settings(timeout_ms=30000, max_passage_chars=20000, concurrency=8, after_response_batch_max=64)
        )

    def test_committed_detector_config_round_trips(self):
        raw = json.loads(DETECTORS_PATH.read_text(encoding="utf-8"))
        config = InjectionDetectorConfig.model_validate(raw)
        assert config.model_dump(mode="json") == raw

    def test_detector_config_without_semantic_block(self):
        raw = json.loads(DETECTORS_PATH.read_text(encoding="utf-8"))
        raw.pop("semantic", None)
        config = InjectionDetectorConfig.model_validate(raw)
        assert config.semantic is None
        assert config.model_dump(mode="json") == raw

    def test_detector_config_with_semantic_block(self):
        raw = json.loads(DETECTORS_PATH.read_text(encoding="utf-8"))
        config = InjectionDetectorConfig.model_validate({**raw, "semantic": _settings()})
        assert config.semantic is not None and config.semantic.timeout_ms == 4000
        assert config.model_dump(mode="json")["semantic"] == _settings()
