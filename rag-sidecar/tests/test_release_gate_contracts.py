"""Phase 5.3 D-33 to D-36: the release gate config and result; skipped is never folded into passed."""

import json
from pathlib import Path
from typing import Any

import pytest
from _contract_walk import unconstrained_strings
from pydantic import ValidationError

from rag_sidecar.contracts.release_gate import (
    CARRY_MAX_AGE_LIMIT,
    CarryPathRule,
    ReleaseCarryForwardConfig,
    ReleaseGateConfig,
    ReleaseGatePart,
    ReleaseGateResult,
)

SHA = "0123456789abcdef0123456789abcdef01234567"
H = "a" * 64


def _parts(**results: str) -> list[dict[str, Any]]:
    base = {"nightly_absolute": "passed", "judge_floors": "passed", "ship_check": "not_applicable", "pr_smoke": "passed"}
    base.update(results)
    parts = []
    for part, result in base.items():
        entry: dict[str, Any] = {"part": part, "result": result}
        if result in ("skipped", "failed"):
            entry["reason"] = "judge_keys_missing" if result == "skipped" else "false_answer_rate"
        if result == "not_applicable":
            entry["reason"] = "population_legacy"
        parts.append(entry)
    return parts


def _result(**overrides: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "sha": SHA,
        "result": "passed",
        "parts": _parts(),
        "gate_file_hashes": {"quality_gates": H, "release_gate": H, "noise": H},
        "changed_gate_files": [],
        "source": "ci",
        "report_hashes": {"nightly": H},
        "created_at": "2026-01-05T06:00:00Z",
    }
    data.update(overrides)
    return data


def test_passed_result_validates_and_holds_no_text():
    ReleaseGateResult.model_validate(_result())
    assert unconstrained_strings(ReleaseGateResult, allow=frozenset({"override_reason"})) == []


def test_sha_must_be_forty_hex():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(sha="abc123"))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(sha="g" * 40))


def test_skipped_needs_a_reason_and_is_never_passed():
    parts = _parts(judge_floors="skipped")
    ReleaseGateResult.model_validate(_result(result="skipped", skip_reason="judge_keys_missing", parts=parts))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(result="skipped", parts=parts))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(result="passed", parts=parts))


def test_a_failed_part_makes_the_result_failed():
    parts = _parts(nightly_absolute="failed")
    ReleaseGateResult.model_validate(_result(result="failed", parts=parts))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(result="passed", parts=parts))


def test_not_applicable_only_for_ship_check():
    ReleaseGatePart.model_validate({"part": "ship_check", "result": "not_applicable", "reason": "population_legacy"})
    with pytest.raises(ValidationError):
        ReleaseGatePart.model_validate({"part": "judge_floors", "result": "not_applicable"})
    with pytest.raises(ValidationError):
        ReleaseGatePart.model_validate({"part": "judge_floors", "result": "skipped"})


def test_result_values_are_closed():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(result="success"))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(source="manual"))


def test_override_needs_actor_and_a_capped_reason():
    override = _result(source="override", actor="repo-admin", override_reason="Emergency fix for a broken build")
    ReleaseGateResult.model_validate(override)
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate({**override, "actor": None})
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate({**override, "override_reason": "too short"})
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate({**override, "override_reason": "x" * 501})
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(override_reason="Emergency fix for a broken build"))


def test_local_prerelease_source_is_accepted():
    ReleaseGateResult.model_validate(_result(source="local_prerelease", actor="repo-admin"))


def _config(**overrides: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "status_context": "rag-release-gate",
        "required_parts": ["nightly_absolute", "judge_floors", "ship_check", "pr_smoke"],
        "provenance": {"source": "defaults"},
    }
    data.update(overrides)
    return data


def test_release_gate_config():
    config = ReleaseGateConfig.model_validate(_config())
    assert config.status_context == "rag-release-gate"
    with pytest.raises(ValidationError):
        ReleaseGateConfig.model_validate(_config(status_context="release"))
    with pytest.raises(ValidationError):
        ReleaseGateConfig.model_validate(_config(required_parts=["nightly_absolute", "manual_review"]))
    with pytest.raises(ValidationError):
        ReleaseGateConfig.model_validate(_config(required_parts=["pr_smoke", "pr_smoke"]))
    with pytest.raises(ValidationError):
        ReleaseGateConfig.model_validate(_config(required_parts=[]))


# Phase 5.3 D-74, D-79: the gate-input fingerprint and the carried block.

ANCHOR_SHA = "b" * 40


def _fingerprint() -> dict[str, Any]:
    return {"files": {"carry_rule": H}, "recorded": {"judge_running": H, "effective_config": H}, "golden_set_version": 3}


def _anchor_parts() -> list[dict[str, Any]]:
    return _parts()


def _carried_from(**overrides: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "anchor_sha": ANCHOR_SHA,
        "anchor_run_id": 42,
        "anchor_created_at": "2026-01-04T06:00:00Z",
        "anchor_result_sha256": H,
        "rule_sha256": H,
        "max_age_days": 7,
        "differing_paths": 2,
        "anchor_parts": _anchor_parts(),
    }
    data.update(overrides)
    return data


def _carried_parts(pr_smoke: str = "passed") -> list[dict[str, Any]]:
    parts: list[dict[str, Any]] = [
        {"part": "nightly_absolute", "result": "passed", "reason": "carried_forward"},
        {"part": "judge_floors", "result": "passed", "reason": "carried_forward"},
        {"part": "ship_check", "result": "not_applicable", "reason": "carried_forward"},
    ]
    smoke: dict[str, Any] = {"part": "pr_smoke", "result": pr_smoke}
    if pr_smoke == "failed":
        smoke["reason"] = "pr_smoke_failed"
    if pr_smoke == "skipped":
        smoke["reason"] = "pr_smoke_not_completed"
    return [*parts, smoke]


def _carried(**overrides: Any) -> dict[str, Any]:
    data = _result(parts=_carried_parts(), carried_from=_carried_from(), gate_file_hashes={}, report_hashes={})
    data.update(overrides)
    return data


def test_result_without_new_fields_still_validates():
    result = ReleaseGateResult.model_validate(_result())
    assert result.gate_input_fingerprint is None
    assert result.carried_from is None


def test_full_result_with_fingerprint_validates():
    ReleaseGateResult.model_validate(_result(gate_input_fingerprint=_fingerprint()))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(gate_input_fingerprint={**_fingerprint(), "files": {}}))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(gate_input_fingerprint={**_fingerprint(), "golden_set_version": 0}))


def test_carried_result_validates_in_its_three_outcomes():
    ReleaseGateResult.model_validate(_carried())
    ReleaseGateResult.model_validate(_carried(result="failed", parts=_carried_parts("failed")))
    ReleaseGateResult.model_validate(
        _carried(result="skipped", skip_reason="pr_smoke_not_completed", parts=_carried_parts("skipped"))
    )


def test_carried_from_only_with_source_ci():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(
            _carried(source="override", actor="repo-admin", override_reason="Emergency fix for a broken build")
        )
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(source="local_prerelease", actor="repo-admin"))


def test_carried_from_never_with_a_fingerprint():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(gate_input_fingerprint=_fingerprint()))


def test_carried_forward_reason_needs_carried_from():
    parts = _parts()
    parts[0]["reason"] = "carried_forward"
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_result(parts=parts))


def test_carried_part_without_the_reason_is_refused():
    parts = _carried_parts()
    parts[1] = {"part": "judge_floors", "result": "passed"}
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(parts=parts))


def test_carried_result_needs_pr_smoke():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(parts=_carried_parts()[:3]))


def test_carried_result_needs_every_carried_part():
    parts = [p for p in _carried_parts() if p["part"] != "judge_floors"]
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(parts=parts))


def test_pr_smoke_is_never_carried_forward():
    parts = _carried_parts()
    parts[3] = {"part": "pr_smoke", "result": "passed", "reason": "carried_forward"}
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(parts=parts))


def test_carried_part_must_equal_the_anchor_part():
    parts = _carried_parts()
    parts[2] = {"part": "ship_check", "result": "passed", "reason": "carried_forward"}
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(parts=parts))


def test_anchor_part_failed_or_skipped_is_refused():
    failed = _parts(nightly_absolute="failed")
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(carried_from=_carried_from(anchor_parts=failed)))
    skipped = _parts(judge_floors="skipped")
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(carried_from=_carried_from(anchor_parts=skipped)))


def test_anchor_parts_name_every_carried_part():
    parts = [p for p in _parts() if p["part"] != "ship_check"]
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(carried_from=_carried_from(anchor_parts=parts)))


def test_anchor_created_at_not_later_than_created_at():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(carried_from=_carried_from(anchor_created_at="2026-01-06T06:00:00Z")))
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(created_at="2026-01-05"))


def test_carried_from_field_bounds():
    for overrides in (
        {"max_age_days": 0},
        {"max_age_days": 31},
        {"anchor_run_id": 0},
        {"anchor_created_at": "2026-01-04"},
    ):
        with pytest.raises(ValidationError):
            ReleaseGateResult.model_validate(_carried(carried_from=_carried_from(**overrides)))


# Phase 5.3 D-72, D-73, D-75: the carry-forward rule contract.


def _rule(pattern: str, reason: str = "a reason long enough") -> dict[str, str]:
    return {"pattern": pattern, "reason": reason}


def _carry_config(**overrides: Any) -> dict[str, Any]:
    data: dict[str, Any] = {
        "schema_version": 1,
        "max_age_days": None,
        "non_affecting": [_rule(".planning/**"), _rule("*.md")],
        "always_affecting": [_rule("eval/config/release-carry-forward.json"), _rule("src/**")],
        "fingerprint_files": [{"name": "carry_rule", "path": "eval/config/release-carry-forward.json"}],
        "fingerprint_recorded": ["judge_running", "effective_config"],
        "provenance": {"source": "defaults"},
    }
    data.update(overrides)
    return data


def test_carry_max_age_limit_is_thirty():
    assert CARRY_MAX_AGE_LIMIT == 30


def test_carry_config_ties_max_age_to_provenance():
    ReleaseCarryForwardConfig.model_validate(_carry_config())
    ReleaseCarryForwardConfig.model_validate(_carry_config(max_age_days=7, provenance={"source": "owner_decision"}))
    for value in (0, 31, 7.5, "7", True):
        with pytest.raises(ValidationError):
            ReleaseCarryForwardConfig.model_validate(
                _carry_config(max_age_days=value, provenance={"source": "owner_decision"})
            )
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(max_age_days=7))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(provenance={"source": "owner_decision"}))


@pytest.mark.parametrize("pattern", [".planning/**", "eval/config/release-carry-forward.json", "*.md", "LICENSE"])
def test_carry_pattern_grammar_accepts(pattern: str):
    CarryPathRule.model_validate(_rule(pattern))


@pytest.mark.parametrize(
    "pattern",
    ["**/*.md", "docs/*.md", "docs/**/x", "/abs", "a//b", "a/../b", "./a", "a/", "*", "*.", "", "a b"],
)
def test_carry_pattern_grammar_refuses(pattern: str):
    with pytest.raises(ValidationError):
        CarryPathRule.model_validate(_rule(pattern))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(non_affecting=[_rule(pattern)]))


def test_carry_lists_refuse_repeats_overlap_and_missing_self_guard():
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(non_affecting=[_rule("docs/**"), _rule("docs/**")]))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(non_affecting=[_rule("src/**")]))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(always_affecting=[]))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(always_affecting=[_rule("src/**")]))


def test_carry_fingerprint_names():
    rule = {"name": "carry_rule", "path": "eval/config/release-carry-forward.json"}
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(fingerprint_files=[rule, rule]))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(
            _carry_config(fingerprint_files=[rule, {"name": "noise", "path": "eval/config/**"}])
        )
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(
            _carry_config(fingerprint_files=[{"name": "noise", "path": "eval/config/noise.json"}])
        )
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(
            _carry_config(fingerprint_files=[{"name": "carry_rule", "path": "eval/config/noise.json"}])
        )
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(fingerprint_recorded=["judge_running"]))
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(
            _carry_config(fingerprint_recorded=["judge_running", "effective_config", "judge_running"])
        )


def test_carry_reason_has_a_minimum_length():
    with pytest.raises(ValidationError):
        ReleaseCarryForwardConfig.model_validate(_carry_config(non_affecting=[_rule("docs/**", "too short")]))


# The committed rule file (D-72 to D-75).

RULE_FILE = Path(__file__).resolve().parents[2] / "eval" / "config" / "release-carry-forward.json"


def test_committed_rule_file_validates_with_the_owner_decision_on_n():
    raw = RULE_FILE.read_text(encoding="utf-8")
    config = ReleaseCarryForwardConfig.model_validate_json(raw)
    assert config.max_age_days == 7
    assert config.provenance.source == "owner_decision"
    assert sorted(rule.pattern for rule in config.non_affecting) == sorted(
        [".planning/**", ".claude/**", ".cursor/**", "docs/**", "*.md"]
    )
    data = json.loads(raw)
    assert json.dumps(data, indent=2, sort_keys=True, ensure_ascii=False) + "\n" == raw


def test_carried_sample_with_a_fingerprint_is_refused():
    with pytest.raises(ValidationError):
        ReleaseGateResult.model_validate(_carried(gate_input_fingerprint=_fingerprint()))
