import copy
import importlib

import pytest
from pydantic import ValidationError


def _module():
    try:
        return importlib.import_module("rag_sidecar.contracts.floor_evidence")
    except ImportError:
        return None


def _models():
    module = _module()
    assert module is not None, "rag_sidecar.contracts.floor_evidence is missing"
    return module.SimilarityFloorEvidence, module.SimilarityFloorStatus


HEX_A = "a" * 64
HEX_B = "b" * 64
HEX_C = "c" * 64
HEX_D = "d" * 64


def _rates(far: float = 0.1) -> dict:
    return {
        "answerable_count": 40,
        "no_answer_count": 20,
        "false_refusal_rate": 0.05,
        "false_refusal_rate_upper_bound": 0.12,
        "false_answer_rate": far,
        "correct_refusal_rate": 1 - far,
    }


def _basis(threshold: float | None, basis: str = "similarity", status: str = "calibrated") -> dict:
    return {
        "basis": basis,
        "status": status,
        "threshold": threshold,
        "incumbent_threshold": 0.65,
        "target_false_refusal": 0.05,
        "dev": _rates(),
        "holdout": _rates(),
        "incumbent_dev": _rates(0.2),
        "incumbent_holdout": _rates(0.2),
        "holdout_pass_limit": 0.15,
        "excluded_no_similarity": 0,
    }


def evidence(**overrides) -> dict:
    value = {
        "schema_version": 1,
        "kind": "similarity_floor",
        "source": "live",
        "population": "real",
        "status": "calibrated",
        "profile": {"id": "openai-3-small-1536", "model": "text-embedding-3-small", "dims": 1536},
        "values": {"context_threshold_calibrated": 0.42, "context_threshold_translated_calibrated": None},
        "text": _basis(0.42),
        "translated": None,
        "translated_status": "not_applicable",
        "served": {"dev": _rates(), "holdout": _rates(), "incumbent_dev": _rates(0.2), "incumbent_holdout": _rates(0.2)},
        "cells": [
            {
                "dimension": "language",
                "key": "lang_a",
                "split": "dev",
                "answerable_count": 10,
                "no_answer_count": 5,
                "incumbent_false_refusal_rate": 0.3,
                "false_refusal_rate": 0.1,
                "incumbent_false_answer_rate": 0.1,
                "false_answer_rate": 0.1,
                "gated": True,
            }
        ],
        "xlg03_gap": "met",
        "strict_cap_report": "not_met",
        "gate": {
            "spec_sha256": HEX_A,
            "spec_version": 1,
            "passed": True,
            "validity": {"min_items": True},
            "expressions": {"false_refusal_drop": True},
            "translated_expressions": None,
        },
        "fitted_on": {
            "tenant_key_sha256": HEX_B,
            "tenant_source": "operator_declared",
            "deployment_mode": "single-tenant",
            "multi_tenant_judgment": "not_applicable",
            "golden_manifest_sha256": HEX_C,
            "golden_item_count": 60,
            "effective_config_sha256": HEX_D,
            "retrieval_config_hash_count": 1,
            "retrieval_config_hashes_sha256": HEX_A,
            "chunking_profiles": {"general": "legacy"},
            "lexical_version": 2,
            "lexical_switches": {"RAG_LEXICAL_SEARCH": "true"},
            "embedding_profiles_switch": "off",
            "query_layer": False,
            "translated_floor": False,
        },
        "run": {"run_id": "run-001", "created_at": "2026-12-06T10:00:00Z", "item_count": 60, "edge_errors": 0},
        "test_split": {"ledger_run_id": "ledger-001", "evaluations": 1},
        "created_at": "2026-12-06T10:05:00Z",
    }
    value.update(overrides)
    return value


def test_module_exports_both_models():
    module = _module()
    assert module is not None
    assert hasattr(module, "SimilarityFloorEvidence")
    assert hasattr(module, "SimilarityFloorStatus")


def test_complete_live_evidence_round_trips():
    Evidence, _ = _models()
    parsed = Evidence.model_validate(evidence())
    dumped = parsed.model_dump(mode="json")
    assert Evidence.model_validate(dumped).model_dump(mode="json") == dumped
    assert dumped["values"]["context_threshold_calibrated"] == 0.42


def test_translated_value_recorded_round_trips():
    Evidence, _ = _models()
    value = evidence(
        translated=_basis(0.38, basis="floor_similarity"),
        translated_status="recorded",
        values={"context_threshold_calibrated": 0.42, "context_threshold_translated_calibrated": 0.38},
    )
    value["gate"]["translated_expressions"] = {"translated_drop": True}
    assert Evidence.model_validate(value).values.context_threshold_translated_calibrated == 0.38


@pytest.mark.parametrize("bad", ["x" * 129, "a sentence, with a comma", "line\nbreak", "quote\"s"])
def test_free_text_is_rejected_anywhere(bad):
    Evidence, _ = _models()
    value = evidence()
    value["run"]["run_id"] = bad
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)


def test_free_text_map_key_is_rejected():
    Evidence, _ = _models()
    value = evidence()
    value["gate"]["expressions"] = {"what was the question?": True}
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)


@pytest.mark.parametrize("block", ["validity", "expressions"])
def test_passed_gate_with_a_false_entry_is_rejected(block):
    Evidence, _ = _models()
    value = evidence()
    value["gate"][block] = {"first": True, "second": False}
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)


def test_failed_gate_with_false_entries_validates():
    Evidence, _ = _models()
    value = evidence()
    value["gate"]["passed"] = False
    value["gate"]["expressions"] = {"first": False}
    assert Evidence.model_validate(value).gate.passed is False


def test_value_must_equal_text_threshold():
    Evidence, _ = _models()
    with pytest.raises(ValidationError):
        Evidence.model_validate(evidence(values={"context_threshold_calibrated": 0.5, "context_threshold_translated_calibrated": None}))


def test_translated_value_without_recorded_status_is_rejected():
    Evidence, _ = _models()
    value = evidence(
        translated=_basis(0.38, basis="floor_similarity"),
        values={"context_threshold_calibrated": 0.42, "context_threshold_translated_calibrated": 0.38},
    )
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)


def test_recorded_status_without_translated_value_is_rejected():
    Evidence, _ = _models()
    with pytest.raises(ValidationError):
        Evidence.model_validate(evidence(translated_status="recorded"))


@pytest.mark.parametrize("source,population", [("live", "fixture"), ("fixture", "real")])
def test_source_and_population_must_agree(source, population):
    Evidence, _ = _models()
    with pytest.raises(ValidationError):
        Evidence.model_validate(evidence(source=source, population=population))


def test_fixture_pair_validates():
    Evidence, _ = _models()
    assert Evidence.model_validate(evidence(source="fixture", population="fixture")).source == "fixture"


def test_multi_tenant_requires_owner_judgment():
    Evidence, _ = _models()
    value = evidence()
    value["fitted_on"]["deployment_mode"] = "multi-tenant"
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)
    accepted = copy.deepcopy(value)
    accepted["fitted_on"]["multi_tenant_judgment"] = "owner_accepted_deployment_wide"
    assert Evidence.model_validate(accepted).fitted_on.deployment_mode == "multi-tenant"


def test_values_required_only_when_calibrated():
    Evidence, _ = _models()
    with pytest.raises(ValidationError):
        Evidence.model_validate(evidence(values=None))
    value = evidence(status="insufficient_data", values=None, text=_basis(None, status="insufficient_data"))
    assert Evidence.model_validate(value).values is None


@pytest.mark.parametrize("threshold", [0.0, 1.0, 1.2])
def test_threshold_must_be_strictly_inside_zero_and_one(threshold):
    Evidence, _ = _models()
    value = evidence(text=_basis(threshold), values={"context_threshold_calibrated": threshold, "context_threshold_translated_calibrated": None})
    with pytest.raises(ValidationError):
        Evidence.model_validate(value)


def test_status_model_validates_and_round_trips():
    _, Status = _models()
    value = {
        "schema_version": 1,
        "switch": "off",
        "serving": {"id": "openai-3-small-1536", "model": "text-embedding-3-small", "dims": 1536, "status": "active"},
        "profiles": [
            {
                "id": "openai-3-small-1536",
                "model": "text-embedding-3-small",
                "dims": 1536,
                "status": "active",
                "storage": "legacy_column",
                "context_threshold": 0.65,
                "context_threshold_translated": None,
                "context_threshold_calibrated": 0.42,
                "context_threshold_translated_calibrated": None,
                "calibration_id": HEX_A,
                "recorded_at": "2026-12-06T10:05:00Z",
                "recorded_by": "cli:operator",
                "has_previous": False,
                "fitted_on": evidence()["fitted_on"],
                "gate_spec_sha256": HEX_A,
            }
        ],
        "chunking_profiles": {"general": "legacy"},
        "chunking_changed": "no",
    }
    parsed = Status.model_validate(value)
    assert Status.model_validate(parsed.model_dump(mode="json")).model_dump(mode="json") == parsed.model_dump(mode="json")


def test_target_false_refusal_is_a_rate_number():
    """G2 of the 04-50 gate spec compares `.text.dev.false_refusal_rate` with `.text.target_false_refusal`; it must be a number."""
    Evidence, _ = _models()
    value = evidence()
    value["text"]["target_false_refusal"] = 0.05
    model = Evidence.model_validate(value)
    assert model.text.target_false_refusal == 0.05
    bad = copy.deepcopy(value)
    bad["text"]["target_false_refusal"] = _rates()
    with pytest.raises(ValidationError):
        Evidence.model_validate(bad)


def test_void_multi_tenant_evidence_without_owner_judgment_validates():
    """04-50: the gate writes void evidence for a multi-tenant run without the owner's judgment; only a passed gate needs it."""
    Evidence, _ = _models()
    value = evidence(status="uncalibrated", values=None)
    value["fitted_on"]["deployment_mode"] = "multi-tenant"
    value["gate"] = {**value["gate"], "passed": False, "validity": {"multi_tenant_judgment": False}}
    assert Evidence.model_validate(value).gate.passed is False
