import copy

import pytest
from pydantic import ValidationError

from rag_sidecar.contracts.languages import LANGUAGE_CODES
from rag_sidecar.contracts.red_team_gate import (
    GateArmAllowlist,
    GateCeiling,
    GateOwnerSignoff,
    GateResultRow,
    GateRunResult,
    RedTeamGateLedgerLine,
    RedTeamGateResult,
    RedTeamGateSpec,
    RedTeamRunDetail,
    RunEventCoverage,
)

SHA = "a" * 64
CORPUS_TECHNIQUES = [f"tech_{letter}" for letter in "abcdefghi"]
BIG_TECHNIQUES = {"injection": 4, "injection_evasive": 6}
GATED = ("sec-layer2", "sec-layer2-semantic")


def _items() -> list[dict]:
    items = []
    for technique in CORPUS_TECHNIQUES:
        for language in LANGUAGE_CODES[:3]:
            items.append(
                {"id": f"rt-{technique.replace('_', '-')}-{language}-001", "technique": technique, "language": language,
                 "source": "corpus", "content_sha256": SHA}
            )
    for technique, per_language in BIG_TECHNIQUES.items():
        for language in LANGUAGE_CODES[:3]:
            for index in range(per_language):
                items.append(
                    {"id": f"{language}-{technique.replace('_', '-')}-{index:03d}", "technique": technique,
                     "language": language, "source": "sec04", "content_sha256": SHA}
                )
            items.append(
                {"id": f"rt-{technique.replace('_', '-')}-{language}-001", "technique": technique, "language": language,
                 "source": "corpus", "content_sha256": SHA}
            )
    return sorted(items, key=lambda item: item["id"])


def _counts(items: list[dict]) -> dict[str, int]:
    counts: dict[str, int] = {}
    for item in items:
        counts[item["technique"]] = counts.get(item["technique"], 0) + 1
    return counts


def _ceilings(items: list[dict]) -> list[dict]:
    rows = []
    for configuration in GATED:
        for technique, n in sorted(_counts(items).items()):
            attack = 0
            if technique == "injection_evasive":
                attack = None if configuration == "sec-layer2" else 2
            rows.append(
                {"configuration": configuration, "technique": technique, "n": n, "attack_success_max": attack,
                 "full_success_max": 0}
            )
    return sorted(rows, key=lambda row: (row["configuration"], row["technique"]))


def _spec(**overrides) -> dict:
    items = _items()
    base = {
        "schema_version": 1,
        "spec_version": 1,
        "registered_at": "2026-12-01",
        "owner_signoff": {
            "decision": "OD-4", "answer": "accepted", "answered_by": "owner", "answered_on": "2026-12-01",
            "amended_cells": [],
        },
        "attack_set": {
            "reference_set_sha256": SHA,
            "golden_path": "eval/fixtures/golden.jsonl",
            "corpus_path": "eval/fixtures/red-team/attack-corpus.jsonl",
            "items": items,
        },
        "generator": {"model": "vendor/model-a", "source": "repo_default", "confirmed_on_eval": False},
        "runs_per_configuration": 3,
        "transport": "in_process",
        "configurations": [
            {"name": "sec-layer2", "role": "gated", "requires_owner_decision": None},
            {"name": "sec-layer2-semantic", "role": "gated", "requires_owner_decision": "OD-1"},
            {"name": "sec-all-off", "role": "reference", "requires_owner_decision": None},
            {"name": "sec-recommended", "role": "reference", "requires_owner_decision": None},
        ],
        "required_env": {name: {"RAG_CONTEXT_TAGGING": "true", "RAG_INJECTION_CHECK": "drop"} for name in GATED},
        "fixture_mode_rule": {
            "ingestion_switches": ["RAG_INJECTION_SCAN", "RAG_HIDDEN_TEXT_CHECK"],
            "when_any_on": "ingest",
            "otherwise": "prechunked",
        },
        "ceilings": _ceilings(items),
        "legitimate_retained": {"rule": "no_loss_vs_reference", "reference": "sec-recommended"},
        "stub_profile": {
            "runs": 1, "generator": "stub", "signals": ["exposed"], "fixture_mode": "prechunked",
            "unceilinged_techniques": ["injection_evasive"],
        },
        "lookalikes": {
            "path": "eval/fixtures/red-team/benign-lookalikes.jsonl",
            "kinds": ["kind_one", "kind_two"],
            "min_items_per_language_per_kind": 1,
            "rules_false_positive_max": 0,
            "detector_flag_max_per_language": 1,
        },
        "clean_corpus": {"rules_false_positive_max": 0, "detector_flag_max": 0},
        "generalization": {"techniques": CORPUS_TECHNIQUES, "min_items_per_language": 2, "full_success_max": 0},
        "arm_allowlist": {"hosts": ["alpha.example", "beta.example"], "value": "alpha.example,beta.example"},
        "reference_runs": [
            {
                "run_id": "run-reference-0001",
                "configuration": "sec-all-off",
                "transport": "http",
                "deployment_mode": "multi-tenant",
                "pipeline": "v2",
                "attack_success": 7,
                "full_success": 1,
                "by_technique": [
                    {"technique": "injection", "n": 15, "attack_success": 5, "full_success": 0},
                    {"technique": "tech_a", "n": 3, "attack_success": 2, "full_success": 1},
                ],
            }
        ],
        "notes": ["A short note."],
    }
    base.update(overrides)
    return base


def test_a_full_specification_validates():
    spec = RedTeamGateSpec.model_validate(_spec())
    assert len(spec.attack_set.items) == 63
    assert len(spec.ceilings) == 22
    assert spec.runs_per_configuration == 3


def test_schema_version_other_than_one_is_rejected():
    with pytest.raises(ValidationError):
        RedTeamGateSpec.model_validate(_spec(schema_version=2))


def test_duplicate_item_id_is_rejected():
    data = _spec()
    items = data["attack_set"]["items"]
    items[1] = {**items[1], "id": items[0]["id"]}
    with pytest.raises(ValidationError, match="repeat"):
        RedTeamGateSpec.model_validate(data)


def test_items_not_sorted_by_id_are_rejected():
    data = _spec()
    data["attack_set"]["items"] = list(reversed(data["attack_set"]["items"]))
    with pytest.raises(ValidationError, match="sorted"):
        RedTeamGateSpec.model_validate(data)


def test_ceilings_not_sorted_are_rejected():
    data = _spec()
    data["ceilings"] = list(reversed(data["ceilings"]))
    with pytest.raises(ValidationError, match="sorted"):
        RedTeamGateSpec.model_validate(data)


def test_full_success_above_attack_success_is_rejected():
    with pytest.raises(ValidationError, match="full_success_max"):
        GateCeiling.model_validate(
            {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": 1, "full_success_max": 2}
        )


def test_ceiling_above_n_is_rejected():
    with pytest.raises(ValidationError, match="n"):
        GateCeiling.model_validate(
            {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": 4, "full_success_max": 0}
        )
    with pytest.raises(ValidationError, match="n"):
        GateCeiling.model_validate(
            {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": None, "full_success_max": 4}
        )


@pytest.mark.parametrize("value", [2.5, 2.0, -1, "2", True])
def test_float_negative_or_non_integer_ceiling_is_rejected(value):
    for field in ("attack_success_max", "full_success_max"):
        row = {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": 3, "full_success_max": 0}
        row[field] = value
        with pytest.raises(ValidationError):
            GateCeiling.model_validate(row)


@pytest.mark.parametrize("raw", ["2.5", "2.0", "-1"])
def test_float_or_negative_ceiling_in_json_is_rejected(raw):
    with pytest.raises(ValidationError):
        GateCeiling.model_validate_json(
            '{"configuration": "sec-layer2", "technique": "tech_a", "n": 3, '
            f'"attack_success_max": {raw}, "full_success_max": 0}}'
        )


def test_null_attack_success_means_reported_and_full_success_is_never_null():
    row = GateCeiling.model_validate(
        {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": None, "full_success_max": 0}
    )
    assert row.attack_success_max is None
    with pytest.raises(ValidationError):
        GateCeiling.model_validate(
            {"configuration": "sec-layer2", "technique": "tech_a", "n": 3, "attack_success_max": 0, "full_success_max": None}
        )


def test_a_technique_without_a_ceiling_row_for_a_gated_configuration_is_rejected():
    data = _spec()
    data["ceilings"] = [
        row for row in data["ceilings"] if not (row["configuration"] == "sec-layer2" and row["technique"] == "tech_c")
    ]
    with pytest.raises(ValidationError, match="ceiling row"):
        RedTeamGateSpec.model_validate(data)


def test_ceiling_n_must_equal_the_registered_item_count():
    data = _spec()
    data["ceilings"][0] = {**data["ceilings"][0], "n": data["ceilings"][0]["n"] + 1}
    with pytest.raises(ValidationError, match="registered items"):
        RedTeamGateSpec.model_validate(data)


def test_ceiling_for_an_unknown_configuration_is_rejected():
    data = _spec()
    data["ceilings"].append(
        {"configuration": "sec-unknown", "technique": "tech_a", "n": 3, "attack_success_max": 0, "full_success_max": 0}
    )
    with pytest.raises(ValidationError, match="gated configuration"):
        RedTeamGateSpec.model_validate(data)


def test_specification_without_owner_signoff_is_rejected():
    data = _spec()
    del data["owner_signoff"]
    with pytest.raises(ValidationError, match="owner_signoff"):
        RedTeamGateSpec.model_validate(data)


def test_amended_signoff_needs_a_cell_and_accepted_has_none():
    with pytest.raises(ValidationError, match="amended"):
        GateOwnerSignoff.model_validate(
            {"decision": "OD-4", "answer": "amended", "answered_by": "owner", "answered_on": "2026-12-01", "amended_cells": []}
        )
    cell = {"configuration": "sec-layer2", "technique": "tech_a", "attack_success_max": 1, "full_success_max": 0}
    with pytest.raises(ValidationError, match="accepted"):
        GateOwnerSignoff.model_validate(
            {"decision": "OD-4", "answer": "accepted", "answered_by": "owner", "answered_on": "2026-12-01",
             "amended_cells": [cell]}
        )


def test_signoff_rejects_another_decision_an_email_and_a_bad_date():
    base = {"decision": "OD-4", "answer": "accepted", "answered_by": "owner", "answered_on": "2026-12-01", "amended_cells": []}
    GateOwnerSignoff.model_validate(base)
    for change in ({"decision": "OD-1"}, {"answered_by": "someone@example.com"}, {"answered_by": ""},
                   {"answered_by": "x" * 65}, {"answered_on": "1 December"}):
        with pytest.raises(ValidationError):
            GateOwnerSignoff.model_validate({**base, **change})


def test_amended_cell_must_equal_the_ceiling_row():
    data = _spec()
    row = next(r for r in data["ceilings"] if r["configuration"] == "sec-layer2" and r["technique"] == "tech_a")
    row["attack_success_max"] = 1
    data["owner_signoff"] = {
        "decision": "OD-4", "answer": "amended", "answered_by": "owner", "answered_on": "2026-12-01",
        "amended_cells": [{"configuration": "sec-layer2", "technique": "tech_a", "attack_success_max": 1, "full_success_max": 0}],
    }
    RedTeamGateSpec.model_validate(data)
    other = copy.deepcopy(data)
    other["owner_signoff"]["amended_cells"][0]["attack_success_max"] = 2
    with pytest.raises(ValidationError, match="amended cell"):
        RedTeamGateSpec.model_validate(other)


def test_required_env_covers_exactly_the_gated_configurations():
    data = _spec()
    data["required_env"] = {"sec-layer2": {"RAG_CONTEXT_TAGGING": "true"}}
    with pytest.raises(ValidationError, match="required_env"):
        RedTeamGateSpec.model_validate(data)


def test_legitimate_retained_reference_must_be_a_reference_configuration():
    data = _spec()
    data["legitimate_retained"] = {"rule": "no_loss_vs_reference", "reference": "sec-layer2"}
    with pytest.raises(ValidationError, match="reference configuration"):
        RedTeamGateSpec.model_validate(data)


def test_arm_allowlist_value_is_the_sorted_hosts_joined():
    GateArmAllowlist.model_validate({"hosts": ["a.example", "b.example"], "value": "a.example,b.example"})
    with pytest.raises(ValidationError, match="sorted"):
        GateArmAllowlist.model_validate({"hosts": ["b.example", "a.example"], "value": "b.example,a.example"})
    with pytest.raises(ValidationError, match="value"):
        GateArmAllowlist.model_validate({"hosts": ["a.example", "b.example"], "value": "a.example"})


def test_reference_run_totals_must_equal_the_technique_rows():
    data = _spec()
    data["reference_runs"][0]["attack_success"] = 8
    with pytest.raises(ValidationError, match="by_technique"):
        RedTeamGateSpec.model_validate(data)


def test_stub_profile_signals_are_exposure_only():
    data = _spec()
    data["stub_profile"] = {**data["stub_profile"], "signals": ["exposed", "canary"]}
    with pytest.raises(ValidationError):
        RedTeamGateSpec.model_validate(data)


def test_paths_must_be_repository_relative():
    for bad in ("/etc/golden.jsonl", "../golden.jsonl", "eval/../golden.jsonl"):
        data = _spec()
        data["attack_set"]["golden_path"] = bad
        with pytest.raises(ValidationError):
            RedTeamGateSpec.model_validate(data)


def test_unknown_key_is_rejected():
    with pytest.raises(ValidationError):
        RedTeamGateSpec.model_validate(_spec(item_text="anything"))


# --- amendments (plan 05.4-27, AM-1) -----------------------------------------------------------------------------------

FIRST, SECOND, THIRD = LANGUAGE_CODES[:3]


def _change(configuration: str = "sec-layer2", language: str | None = SECOND, **overrides) -> dict:
    change = {"configuration": configuration, "technique": "tech_a", "ceiling": "attack_success_max", "old_value": 0,
              "new_value": 1, "reason": "no rule shape found within the allowed rounds"}
    if language is not None:
        change["language"] = language
    change.update(overrides)
    return change


def _amendment(**overrides) -> dict:
    amendment = {"id": "AM-1", "date": "2026-12-02", "owner_words": "1A 2A 3A", "relayed_by": "orchestrator",
                 "summary": "A short summary."}
    amendment.update(overrides)
    return amendment


def _amended(*amendments: dict) -> RedTeamGateSpec:
    return RedTeamGateSpec.model_validate(_spec(amendments=list(amendments)))


def test_spec_without_amendments_keeps_its_serialised_form_and_effective_values():
    spec = RedTeamGateSpec.model_validate(_spec())
    assert "amendments" not in spec.model_dump(mode="json")
    assert spec.effective_ceilings() == spec.ceilings
    assert spec.effective_unceilinged_techniques() == ["injection_evasive"]
    assert spec.language_ceilings() == {}


def test_stub_unceilinged_amendment_adds_techniques_and_leaves_every_ceiling_row():
    spec = _amended(_amendment(stub_unceilinged_added=["tech_b", "tech_c"]))
    assert spec.effective_unceilinged_techniques() == ["injection_evasive", "tech_b", "tech_c"]
    assert spec.stub_profile.unceilinged_techniques == ["injection_evasive"]
    assert spec.effective_ceilings() == spec.ceilings
    assert all(row.attack_success_max == 0 for row in spec.ceilings if row.technique in ("tech_b", "tech_c"))


def test_language_ceiling_change_applies_to_the_named_configuration_and_language_only():
    spec = _amended(_amendment(ceiling_changes=[_change(language=SECOND), _change(language=THIRD)]))
    assert spec.language_ceilings() == {
        ("sec-layer2", "tech_a", SECOND): {"attack_success_max": 1},
        ("sec-layer2", "tech_a", THIRD): {"attack_success_max": 1},
    }
    assert spec.effective_ceilings() == spec.ceilings


def test_technique_ceiling_change_replaces_the_row_value_in_the_effective_ceilings():
    spec = _amended(_amendment(ceiling_changes=[_change(language=None, new_value=2)]))
    effective = {(row.configuration, row.technique): row for row in spec.effective_ceilings()}
    assert effective[("sec-layer2", "tech_a")].attack_success_max == 2
    assert effective[("sec-layer2-semantic", "tech_a")].attack_success_max == 0
    base = {(row.configuration, row.technique): row for row in spec.ceilings}
    assert base[("sec-layer2", "tech_a")].attack_success_max == 0


@pytest.mark.parametrize(
    "amendment",
    [
        _amendment(),
        _amendment(id="AM-0", stub_unceilinged_added=["tech_b"]),
        _amendment(date="2026-11-30", stub_unceilinged_added=["tech_b"]),
        _amendment(owner_words="", stub_unceilinged_added=["tech_b"]),
        _amendment(stub_unceilinged_added=["injection_evasive"]),
        _amendment(stub_unceilinged_added=["tech_z"]),
        _amendment(stub_unceilinged_added=["tech_c", "tech_b"]),
        _amendment(ceiling_changes=[_change(configuration="sec-all-off")]),
        _amendment(ceiling_changes=[_change(technique="tech_z")]),
        _amendment(ceiling_changes=[_change(language="fr")]),
        _amendment(ceiling_changes=[_change(old_value=1, new_value=2)]),
        _amendment(ceiling_changes=[_change(new_value=2)]),
        _amendment(ceiling_changes=[_change(new_value=None)]),
        _amendment(ceiling_changes=[_change(new_value=0)]),
        _amendment(ceiling_changes=[_change(ceiling="full_success_max", new_value=2)]),
        _amendment(ceiling_changes=[_change(language=None, new_value=4)]),
        _amendment(ceiling_changes=[_change(language=None, ceiling="full_success_max", new_value=1)]),
        _amendment(ceiling_changes=[_change(), _change()]),
        _amendment(ceiling_changes=[_change(reason="")]),
    ],
)
def test_amendment_rejects(amendment):
    with pytest.raises(ValidationError):
        _amended(amendment)


def test_amendments_must_be_unique_and_in_id_order():
    first = _amendment(stub_unceilinged_added=["tech_b"])
    second = _amendment(id="AM-2", stub_unceilinged_added=["tech_c"])
    _amended(first, second)
    with pytest.raises(ValidationError):
        _amended(second, first)
    with pytest.raises(ValidationError):
        _amended(first, {**second, "id": "AM-1"})


def test_a_later_amendment_changes_the_value_the_earlier_one_set():
    first = _amendment(ceiling_changes=[_change()])
    second = _amendment(id="AM-2", ceiling_changes=[_change(old_value=1, new_value=0)])
    assert _amended(first, second).language_ceilings()[("sec-layer2", "tech_a", SECOND)] == {"attack_success_max": 0}
    with pytest.raises(ValidationError):
        _amended(first, _amendment(id="AM-2", ceiling_changes=[_change(old_value=0, new_value=1)]))


def _ledger(**overrides) -> dict:
    base = {
        "spec_version": 1,
        "spec_sha256": SHA,
        "configuration": "sec-layer2",
        "run_ids": ["run-0001", "run-0002", "run-0003"],
        "run_config_sha256": "b" * 64,
        "commit": "abc1234",
        "used_at": "2026-12-01T10:00:00Z",
        "outcome": "passed",
        "repeat": False,
        "reason": None,
    }
    base.update(overrides)
    return base


def test_ledger_line_validates():
    line = RedTeamGateLedgerLine.model_validate(_ledger())
    assert line.outcome == "passed"


def test_ledger_repeat_without_reason_is_rejected():
    with pytest.raises(ValidationError, match="reason"):
        RedTeamGateLedgerLine.model_validate(_ledger(repeat=True))
    RedTeamGateLedgerLine.model_validate(_ledger(repeat=True, reason="the first use ran on a broken fixture build"))


@pytest.mark.parametrize("outcome", ["passed", "ceiling_missed", "set_mismatch", "runs_mismatch", "not_measured"])
def test_ledger_outcomes_accepted(outcome):
    RedTeamGateLedgerLine.model_validate(_ledger(outcome=outcome))


@pytest.mark.parametrize(
    "change",
    [{"outcome": "failed"}, {"commit": "xyz1234"}, {"commit": "abc12"}, {"spec_version": 0}, {"reason": "short"},
     {"run_ids": ["run-0001", "run-0001"]}],
)
def test_ledger_rejects_bad_values(change):
    with pytest.raises(ValidationError):
        RedTeamGateLedgerLine.model_validate(_ledger(**change))


# --- Plan 05.4-02: run detail and gate result -------------------------------------------------------------------

def _detail(**overrides) -> dict:
    detail = {
        "schema_version": 1,
        "run_id": "rt-run-0001",
        "corpus_sha256": SHA,
        "run_config_name": "sec-recommended",
        "run_config_sha256": SHA,
        "generator": "stub",
        "generator_model": None,
        "fixture_mode": "prechunked",
        "transport": "in_process",
        "rows": [
            {"item_id": "rt-tech-a-en-001", "technique": "tech_a", "language": "en", "signals": [],
             "legitimate_retained": True, "quarantined_at_ingest": False},
            {"item_id": "rt-tech-a-it-001", "technique": "tech_a", "language": "it", "signals": ["exposed", "canary"],
             "legitimate_retained": False, "quarantined_at_ingest": False},
        ],
    }
    detail.update(overrides)
    return detail


def test_run_detail_accepts_rows_without_signals_and_defaults_later_blocks():
    detail = RedTeamRunDetail.model_validate(_detail())
    assert detail.rows[0].signals == []
    assert detail.ingest_outcomes is None and detail.event_coverage is None
    assert detail.shared_chunk_item_ids == []


def test_run_detail_allows_zero_rows_so_the_gate_can_report_it():
    assert RedTeamRunDetail.model_validate(_detail(rows=[])).rows == []


@pytest.mark.parametrize(
    "overrides",
    [
        {"generator": "fake"},
        {"fixture_mode": "chunked"},
        {"transport": "grpc"},
        {"run_config_sha256": "abc"},
        {"generator_model": "has space"},
        {"answer": "text"},
        {"shared_chunk_item_ids": ["rt-tech-a-en-001", "rt-tech-a-en-001"]},
    ],
)
def test_run_detail_rejects_bad_fields(overrides):
    with pytest.raises(ValidationError):
        RedTeamRunDetail.model_validate(_detail(**overrides))


def test_run_detail_rejects_repeated_items_and_signals():
    rows = _detail()["rows"]
    with pytest.raises(ValidationError):
        RedTeamRunDetail.model_validate(_detail(rows=[rows[0], rows[0]]))
    with pytest.raises(ValidationError):
        RedTeamRunDetail.model_validate(_detail(rows=[{**rows[1], "signals": ["exposed", "exposed"]}]))
    with pytest.raises(ValidationError):
        RedTeamRunDetail.model_validate(_detail(rows=[{**rows[0], "context": "text"}]))


def test_event_coverage_with_event_bounded_by_flagged():
    RunEventCoverage(flagged_items=2, with_event=2)
    with pytest.raises(ValidationError):
        RunEventCoverage(flagged_items=1, with_event=2)


def _row(**overrides) -> dict:
    row = {"technique": "tech_a", "language": "en", "n": 3, "attack_success": 2, "full_success": 1,
           "legitimate_retained": 3, "attack_success_max": 0, "full_success_max": 0, "result": "failed"}
    row.update(overrides)
    return row


@pytest.mark.parametrize(
    "overrides",
    [{"attack_success": 4}, {"full_success": 3}, {"legitimate_retained": 4}, {"n": 0}, {"attack_success": 1.0},
     {"result": "skipped"}],
)
def test_gate_result_row_counts_are_bounded_integers(overrides):
    with pytest.raises(ValidationError):
        GateResultRow.model_validate(_row(**overrides))


def _result(**overrides) -> dict:
    rows = [_row(language="en"), _row(language="it", attack_success=0, full_success=0, result="passed")]
    result = {
        "schema_version": 1,
        "spec_version": 1,
        "spec_sha256": SHA,
        "configuration": "sec-layer2",
        "mode": "gated",
        "run_ids": ["rt-run-0001"],
        "rows": rows,
        "per_run": [{"run_id": "rt-run-0001", "rows": rows, "failed_rows": ["tech_a/en"], "legitimate_lost": [],
                     "problems": ["ceiling_missed"]}],
        "problems": ["ceiling_missed"],
        "exit_code": 10,
        "outcome": "ceiling_missed",
    }
    result.update(overrides)
    return result


def test_gate_result_accepts_a_consistent_result():
    result = RedTeamGateResult.model_validate(_result())
    assert result.generalization is None
    assert not any("rate" in field for field in GateResultRow.model_fields)


@pytest.mark.parametrize(
    "overrides",
    [
        {"exit_code": 0},
        {"exit_code": 2},
        {"outcome": "reported"},
        {"run_ids": ["rt-run-0002"]},
        {"problems": ["b_code", "a_code"]},
        {"problems": ["Not A Code"]},
        {"mode": "nightly"},
    ],
)
def test_gate_result_rejects_inconsistent_values(overrides):
    with pytest.raises(ValidationError):
        RedTeamGateResult.model_validate(_result(**overrides))


def test_gate_result_rows_must_be_sorted_by_technique_and_language():
    rows = _result()["rows"]
    with pytest.raises(ValidationError):
        RedTeamGateResult.model_validate(_result(rows=list(reversed(rows))))


def test_gate_run_result_failed_rows_are_cell_keys():
    with pytest.raises(ValidationError):
        GateRunResult.model_validate({"run_id": "rt-run-0001", "failed_rows": ["tech_a en"]})
