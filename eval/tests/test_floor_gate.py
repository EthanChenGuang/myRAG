"""04-50: the similarity floor gate. Synthetic numbers only; the passing fit is built by hand and each test changes one value."""

import copy
import hashlib
import importlib
import json
import shutil
import subprocess
from pathlib import Path

import pytest
from rag_sidecar.contracts.floor_evidence import SimilarityFloorEvidence

REPO = Path(__file__).resolve().parents[2]
SPEC = REPO / "eval" / "config" / "similarity-floor-gate.json"
SPEC_RAW = json.loads(SPEC.read_text(encoding="utf-8"))
SPEC_SHA = hashlib.sha256(json.dumps(SPEC_RAW, sort_keys=True, separators=(",", ":")).encode("utf-8")).hexdigest()
LEDGER_RUN_ID = f"{SPEC_SHA[:12]}-04-similarity-floor.holdout-1"
HEX = "c" * 64


def _gate():
    try:
        module = importlib.import_module("rag_eval.floor_gate")
    except ImportError:
        module = None
    assert module is not None, "rag_eval.floor_gate is missing"
    return module


def _rates(a, n, fr, fa, cr=None):
    return {
        "answerable_count": a,
        "no_answer_count": n,
        "false_refusal_rate": fr,
        "false_refusal_rate_upper_bound": min(1.0, fr + 0.1),
        "false_answer_rate": fa,
        "correct_refusal_rate": 1 - fa if cr is None else cr,
    }


def _block(threshold=0.42, basis="similarity"):
    return {
        "basis": basis,
        "status": "calibrated",
        "threshold": threshold,
        "incumbent_threshold": 0.65,
        "target_false_refusal": 0.05,
        "dev": _rates(40, 20, 0.025, 0.3),
        "holdout": _rates(10, 5, 0.1, 0.3),
        "incumbent_dev": _rates(40, 20, 0.3, 0.1),
        "incumbent_holdout": _rates(10, 5, 0.3, 0.1),
        "holdout_pass_limit": 0.15,
        "excluded_no_similarity": 0,
    }


def _served(dev_fr=0.025):
    return {
        "dev": _rates(40, 20, dev_fr, 0.3),
        "holdout": _rates(10, 5, 0.1, 0.3),
        "incumbent_dev": _rates(40, 20, 0.3, 0.1),
        "incumbent_holdout": _rates(10, 5, 0.3, 0.1),
    }


def _cell(dimension, key, split, gated, fr=0.1, inc=0.2):
    return {
        "dimension": dimension,
        "key": key,
        "split": split,
        "answerable_count": 20 if gated else 5,
        "no_answer_count": 5,
        "incumbent_false_refusal_rate": inc,
        "false_refusal_rate": fr,
        "incumbent_false_answer_rate": 0.1,
        "false_answer_rate": 0.3,
        "gated": gated,
    }


def _cells():
    return [
        _cell("language", "en", "dev", True),
        _cell("pairing", "same", "dev", True, fr=0.1),
        _cell("pairing", "cross", "dev", True, fr=0.11),
        _cell("pairing", "same", "test", False, fr=0.9),
    ]


def passing_fit() -> dict:
    return {
        "source": "live",
        "population": "real",
        "inputs": {
            "environment": "live",
            "target_false_refusal": 0.05,
            "dev_minimums": {"answerable": 20, "no_answer": 10},
            "holdout_minimums": {"answerable": 6, "no_answer": 3},
            "noise_floor": 0.02,
            "incumbent_default": 0.65,
            "cell_minimum_answerable": 20,
            "provenances": ["historical", "human", "production"],
            "review_status": "approved",
        },
        "spec_sha256": SPEC_SHA,
        "facts": {
            "trace_count": 120,
            "pipelines": ["v2"],
            "refusal_floors": ["similarity"],
            "query_layers": ["false"],
            "translated_floors": ["false"],
            "embedding_profiles": ["off"],
            "deployment_modes": ["single-tenant"],
            "embedding_models": ["fake-embed-small"],
            "config_hash_count": 1,
            "gate_decided": 0,
        },
        "population_counts": {
            "counted": 120,
            "counted_dev": 80,
            "counted_test": 40,
            "expected_dev": 80,
            "expected_test": 40,
            "missing_dev": 0,
            "missing_test": 0,
            "excluded": {},
            "violations": 0,
        },
        "basis": "similarity",
        "basis_verified": True,
        "profile": {"id": "openai-3-small-1536", "model": "fake-embed-small", "dims": 1536},
        "profile_verified": True,
        "text": _block(),
        "translated": None,
        "served_both": _served(),
        "served_text_only": _served(),
        "cells_both": _cells(),
        "cells_text_only": _cells(),
        "fitted_on": {
            "tenant_key_sha256": HEX,
            "tenant_source": "operator_declared",
            "deployment_mode": "single-tenant",
            "multi_tenant_judgment": "not_applicable",
            "golden_manifest_sha256": HEX,
            "golden_item_count": 130,
            "effective_config_sha256": HEX,
            "retrieval_config_hash_count": 1,
            "retrieval_config_hashes_sha256": HEX,
            "chunking_profiles": {"general": "legacy"},
            "lexical_version": 2,
            "lexical_switches": {"RAG_LEXICAL_SEARCH": "false"},
            "embedding_profiles_switch": "off",
            "query_layer": False,
            "translated_floor": False,
        },
        "run": {"run_id": "run-synthetic-001", "created_at": "2026-12-06T10:00:00Z", "item_count": 120, "edge_errors": 0},
        "test_split": {"ledger_run_id": LEDGER_RUN_ID, "evaluations": 1},
    }


def translated_fit() -> dict:
    fit = passing_fit()
    fit["basis"] = "floor_similarity"
    fit["text"] = _block(basis="floor_similarity")
    fit["translated"] = _block(threshold=0.38, basis="floor_similarity")
    fit["served_both"] = _served(dev_fr=0.02)
    fit["fitted_on"]["translated_floor"] = True
    return fit


def _ledger(path: Path, lines: int, run_id: str = LEDGER_RUN_ID) -> Path:
    rows = [
        {
            "config_name": "04-similarity-floor.holdout",
            "golden_set": "private",
            "plan_sha256": SPEC_SHA,
            "registered": True,
            "run_id": run_id if i == 0 else f"{run_id}-x{i}",
            "split": "test",
            "used_at": "2026-12-06T10:00:00Z",
        }
        for i in range(lines)
    ]
    path.write_text("".join(json.dumps(r, sort_keys=True) + "\n" for r in rows), encoding="utf-8")
    return path


def run_gate(tmp_path: Path, fit: dict, *, ledger_lines: int = 1, spec: Path = SPEC):
    result = tmp_path / "result.json"
    result.write_text(json.dumps({"schema_version": 1, "production_floor": fit}), encoding="utf-8")
    ledger = _ledger(tmp_path / "ledger.jsonl", ledger_lines)
    out = tmp_path / "evidence.json"
    code = _gate().main(["evaluate", "--result", str(result), "--spec", str(spec), "--out", str(out), "--ledger", str(ledger)])
    raw = json.loads(out.read_text(encoding="utf-8")) if out.is_file() else None
    if raw is not None:
        SimilarityFloorEvidence.model_validate(raw)
    return code, raw


def test_the_passing_fit_passes_with_exit_0(tmp_path):
    code, ev = run_gate(tmp_path, passing_fit())
    assert code == 0
    assert ev["gate"]["passed"] is True
    assert ev["status"] == "calibrated"
    assert ev["values"] == {"context_threshold_calibrated": 0.42, "context_threshold_translated_calibrated": None}
    assert set(ev["gate"]["validity"]) == set(SPEC_RAW["validity"])
    assert set(ev["gate"]["expressions"]) == set(SPEC_RAW["expressions"])
    assert ev["translated_status"] == "not_applicable" and ev["gate"]["translated_expressions"] is None
    assert ev["xlg03_gap"] == "met"


def _set(fit: dict, path: str, value):
    target = fit
    keys = path.split(".")
    for key in keys[:-1]:
        target = target[key]
    target[keys[-1]] = value
    return fit


VALIDITY_CASES = {
    "live_run": [("source", "fixture"), ("population", "fixture")],
    "real_population": [("population_counts.violations", 1)],
    "min_items": [("population_counts.counted", 99)],
    "dev_minimums": [("text.dev.answerable_count", 19)],
    "holdout_minimums": [("text.holdout.answerable_count", 5)],
    "pipeline_v2": [("facts.pipelines", ["legacy", "v2"])],
    "similarity_floor": [("facts.refusal_floors", ["legacy_rule"])],
    "rerank_gate_off": [("facts.gate_decided", 1)],
    "one_effective_config": [("facts.config_hash_count", 2)],
    "profile_verified": [("profile_verified", False)],
    "basis_verified": [("basis_verified", False)],
    "completeness": [("population_counts.missing_dev", 5)],
    "single_use": [],
    "multi_tenant_judgment": [("fitted_on.deployment_mode", "multi-tenant")],
    "spec_inputs_match": [("inputs.target_false_refusal", 0.1)],
}


def test_every_registered_validity_code_has_a_case():
    assert set(VALIDITY_CASES) == set(SPEC_RAW["validity"])
    assert len(VALIDITY_CASES) == 15


def _void(tmp_path, code_name, changes, **kwargs):
    fit = passing_fit()
    for path, value in changes:
        _set(fit, path, value)
    code, ev = run_gate(tmp_path, fit, **kwargs)
    assert code == 11
    assert ev["gate"]["validity"][code_name] is False
    assert ev["gate"]["passed"] is False
    return ev


def test_validity_live_run(tmp_path):
    _void(tmp_path, "live_run", VALIDITY_CASES["live_run"])


def test_validity_real_population(tmp_path):
    _void(tmp_path, "real_population", VALIDITY_CASES["real_population"])


def test_validity_real_population_needs_the_spec_provenances(tmp_path):
    _void(tmp_path, "real_population", [("inputs.provenances", ["human"])])


def test_validity_min_items(tmp_path):
    _void(tmp_path, "min_items", VALIDITY_CASES["min_items"])


def test_validity_dev_minimums(tmp_path):
    _void(tmp_path, "dev_minimums", VALIDITY_CASES["dev_minimums"])


def test_validity_holdout_minimums(tmp_path):
    _void(tmp_path, "holdout_minimums", VALIDITY_CASES["holdout_minimums"])


def test_validity_pipeline_v2(tmp_path):
    _void(tmp_path, "pipeline_v2", VALIDITY_CASES["pipeline_v2"])


def test_validity_similarity_floor(tmp_path):
    _void(tmp_path, "similarity_floor", VALIDITY_CASES["similarity_floor"])


def test_validity_similarity_floor_accepts_unset(tmp_path):
    code, ev = run_gate(tmp_path, _set(passing_fit(), "facts.refusal_floors", [""]))
    assert code == 0 and ev["gate"]["validity"]["similarity_floor"] is True


def test_validity_rerank_gate_off(tmp_path):
    _void(tmp_path, "rerank_gate_off", VALIDITY_CASES["rerank_gate_off"])


def test_validity_one_effective_config(tmp_path):
    _void(tmp_path, "one_effective_config", VALIDITY_CASES["one_effective_config"])


def test_validity_profile_verified(tmp_path):
    _void(tmp_path, "profile_verified", VALIDITY_CASES["profile_verified"])


def test_validity_basis_verified(tmp_path):
    _void(tmp_path, "basis_verified", VALIDITY_CASES["basis_verified"])


def test_validity_completeness(tmp_path):
    _void(tmp_path, "completeness", VALIDITY_CASES["completeness"])


def test_validity_completeness_counts_edge_errors(tmp_path):
    _void(tmp_path, "completeness", [("run.edge_errors", 7)])


def test_validity_single_use_without_a_ledger_line(tmp_path):
    _void(tmp_path, "single_use", [], ledger_lines=0)


def test_validity_single_use_with_two_ledger_lines(tmp_path):
    _void(tmp_path, "single_use", [], ledger_lines=2)


def test_validity_multi_tenant_judgment(tmp_path):
    _void(tmp_path, "multi_tenant_judgment", VALIDITY_CASES["multi_tenant_judgment"])


def test_validity_multi_tenant_judgment_accepted(tmp_path):
    fit = _set(passing_fit(), "fitted_on.deployment_mode", "multi-tenant")
    _set(fit, "fitted_on.multi_tenant_judgment", "owner_accepted_deployment_wide")
    code, ev = run_gate(tmp_path, fit)
    assert code == 0 and ev["gate"]["validity"]["multi_tenant_judgment"] is True


def test_validity_spec_inputs_match(tmp_path):
    _void(tmp_path, "spec_inputs_match", VALIDITY_CASES["spec_inputs_match"])


def test_validity_spec_inputs_match_needs_the_same_spec(tmp_path):
    _void(tmp_path, "spec_inputs_match", [("spec_sha256", HEX)])


def _failed(tmp_path, expression, changes, fit=None):
    fit = fit or passing_fit()
    for path, value in changes:
        _set(fit, path, value)
    code, ev = run_gate(tmp_path, fit)
    assert code == 10
    assert all(ev["gate"]["validity"].values())
    assert ev["gate"]["expressions"][expression] is False
    assert ev["gate"]["passed"] is False
    return ev


def test_expression_g1(tmp_path):
    ev = _failed(tmp_path, "G1", [("text.status", "uncalibrated"), ("text.threshold", None)])
    assert ev["status"] == "uncalibrated" and ev["values"] is None


def test_expression_g2(tmp_path):
    _failed(tmp_path, "G2", [("text.dev.false_refusal_rate", 0.06)])


def test_expression_g3(tmp_path):
    ev = _failed(tmp_path, "G3", [("text.holdout.false_refusal_rate", 0.2)])
    assert ev["status"] == "uncalibrated" and ev["values"] is None


def test_expression_g4(tmp_path):
    _failed(tmp_path, "G4", [("served_text_only.holdout.false_refusal_rate", 0.31)])


def test_expression_g5a(tmp_path):
    _failed(tmp_path, "G5A", [("served_text_only.dev.false_answer_rate", 0.5)])


def test_expression_g5b(tmp_path):
    _failed(tmp_path, "G5B", [("served_text_only.dev.correct_refusal_rate", 0.4)])


def test_expression_g6(tmp_path):
    fit = passing_fit()
    fit["cells_text_only"][0]["false_refusal_rate"] = 0.3
    _failed(tmp_path, "G6", [], fit=fit)


def test_expression_g6_ignores_report_only_cells(tmp_path):
    code, _ = run_gate(tmp_path, passing_fit())
    assert code == 0


def test_every_expression_has_a_false_side_case():
    names = {name.removeprefix("test_expression_").upper() for name in globals() if name.startswith("test_expression_g") and "_" not in name.removeprefix("test_expression_")}
    assert names == set(SPEC_RAW["expressions"])
    translated = {name.removeprefix("test_translated_expression_").upper() for name in globals() if name.startswith("test_translated_expression_gt")}
    assert translated == set(SPEC_RAW["translated_expressions"])


def test_a_passing_translated_block_is_recorded_with_the_served_both_rates(tmp_path):
    code, ev = run_gate(tmp_path, translated_fit())
    assert code == 0
    assert ev["translated_status"] == "recorded"
    assert ev["values"]["context_threshold_translated_calibrated"] == 0.38
    assert ev["served"]["dev"]["false_refusal_rate"] == 0.02
    assert set(ev["gate"]["translated_expressions"]) == set(SPEC_RAW["translated_expressions"])
    assert set(ev["gate"]["expressions"]) == set(SPEC_RAW["expressions"])


def _translated_failed(tmp_path, expression, changes):
    fit = translated_fit()
    for path, value in changes:
        _set(fit, path, value)
    code, ev = run_gate(tmp_path, fit)
    assert code == 0
    assert ev["gate"]["translated_expressions"][expression] is False
    assert ev["translated_status"] == "gate_failed"
    assert ev["values"]["context_threshold_translated_calibrated"] is None
    assert ev["served"] == fit["served_text_only"]
    return ev


def test_translated_expression_gt1(tmp_path):
    _translated_failed(tmp_path, "GT1", [("translated.status", "uncalibrated"), ("translated.threshold", None)])


def test_translated_expression_gt2(tmp_path):
    _translated_failed(tmp_path, "GT2", [("translated.dev.false_refusal_rate", 0.06)])


def test_translated_expression_gt3(tmp_path):
    _translated_failed(tmp_path, "GT3", [("translated.holdout.false_refusal_rate", 0.2)])


def test_translated_expression_gt4(tmp_path):
    _translated_failed(tmp_path, "GT4", [("translated.dev.false_refusal_rate", 0.31)])


def test_an_insufficient_translated_block_records_no_translated_value(tmp_path):
    fit = translated_fit()
    _set(fit, "translated.status", "insufficient_data")
    _set(fit, "translated.threshold", None)
    code, ev = run_gate(tmp_path, fit)
    assert code == 0
    assert ev["translated_status"] == "insufficient_data"
    assert ev["values"]["context_threshold_translated_calibrated"] is None


def test_xlg03_gap_not_met_and_insufficient_n(tmp_path):
    fit = passing_fit()
    fit["cells_text_only"][2]["false_refusal_rate"] = 0.15
    _, ev = run_gate(tmp_path, fit)
    assert ev["xlg03_gap"] == "not_met"
    fit = passing_fit()
    fit["cells_text_only"][2]["gated"] = False
    _, ev = run_gate(tmp_path / "b" if (tmp_path / "b").mkdir() is None else tmp_path, fit)
    assert ev["xlg03_gap"] == "insufficient_n"


def test_strict_cap_is_reported_never_gated(tmp_path):
    code, ev = run_gate(tmp_path, passing_fit())
    assert ev["strict_cap_report"] == "not_met"
    assert code == 0
    assert "strict_cap_report" not in ev["gate"]["expressions"]


def test_a_spec_that_does_not_load_exits_12(tmp_path):
    bad = tmp_path / "spec.json"
    bad.write_text("{}", encoding="utf-8")
    result = tmp_path / "result.json"
    result.write_text(json.dumps({"production_floor": passing_fit()}), encoding="utf-8")
    assert _gate().main(["evaluate", "--result", str(result), "--spec", str(bad), "--out", str(tmp_path / "e.json")]) == 12


def test_a_result_without_a_production_floor_exits_2(tmp_path):
    result = tmp_path / "result.json"
    result.write_text(json.dumps({"schema_version": 1}), encoding="utf-8")
    assert _gate().main(["evaluate", "--result", str(result), "--spec", str(SPEC), "--out", str(tmp_path / "e.json")]) == 2


def _jq(expression: str, path: Path) -> str:
    assert shutil.which("jq") is not None, "the jq binary is required for the parity test"
    return subprocess.run(["jq", expression, str(path)], capture_output=True, text=True, check=True).stdout.strip()


@pytest.mark.parametrize("variant", ["passing", "failing", "translated", "translated_failing"])
def test_jq_parity_on_every_registered_expression(tmp_path, variant):
    fit = {
        "passing": passing_fit,
        "failing": lambda: _set(_set(passing_fit(), "served_text_only.dev.correct_refusal_rate", 0.4), "text.holdout.false_refusal_rate", 0.2),
        "translated": translated_fit,
        "translated_failing": lambda: _set(translated_fit(), "translated.dev.false_refusal_rate", 0.31),
    }[variant]()
    run_gate(tmp_path, fit)
    path = tmp_path / "evidence.json"
    stored = json.loads(path.read_text(encoding="utf-8"))
    for key, expression in SPEC_RAW["expressions"].items():
        assert _jq(expression, path) == json.dumps(stored["gate"]["expressions"][key]), key
    if stored["gate"]["translated_expressions"] is not None:
        for key, expression in SPEC_RAW["translated_expressions"].items():
            assert _jq(expression, path) == json.dumps(stored["gate"]["translated_expressions"][key]), key
    assert copy.deepcopy(stored) == stored


# ---------- Task 3: verify-spec and the decision record

TOKEN = r"^[A-Za-z0-9_.:/=+ -]{0,128}$"


def _registration(tmp_path: Path, *, drop: str | None = None, sha: str = SPEC_SHA) -> Path:
    parts = [f"04-50 gate spec: sha256={sha}"]
    parts += list(SPEC_RAW["expressions"].values()) + list(SPEC_RAW["translated_expressions"].values())
    parts += [SPEC_RAW["bound_note"], SPEC_RAW["restart_rule"]]
    body = "\n\n".join(f"`{p}`" if p.startswith(".") or p.startswith("(") or p.startswith("[") else p for p in parts if p != drop)
    path = tmp_path / "prereg.md"
    path.write_text(f"# Registration\n\n{body}\n", encoding="utf-8")
    return path


def test_verify_spec_accepts_a_registration_that_quotes_everything(tmp_path):
    assert _gate().main(["verify-spec", "--spec", str(SPEC), "--registration", str(_registration(tmp_path))]) == 0


def test_verify_spec_needs_the_sha256_line(tmp_path):
    assert _gate().main(["verify-spec", "--spec", str(SPEC), "--registration", str(_registration(tmp_path, sha=HEX))]) == 12


@pytest.mark.parametrize("key", ["G5A", "GT4", "bound_note", "restart_rule"])
def test_verify_spec_needs_every_registered_string_verbatim(tmp_path, key):
    text = {**SPEC_RAW["expressions"], **SPEC_RAW["translated_expressions"], "bound_note": SPEC_RAW["bound_note"], "restart_rule": SPEC_RAW["restart_rule"]}[key]
    assert _gate().main(["verify-spec", "--spec", str(SPEC), "--registration", str(_registration(tmp_path, drop=text))]) == 12


def _decide(tmp_path: Path, *args: str, ledger_lines: int = 0) -> tuple[int, dict, str]:
    ledger = _ledger(tmp_path / "decision-ledger.jsonl", ledger_lines)
    out_json, out_md = tmp_path / "record.json", tmp_path / "record.md"
    code = _gate().main(["decision", *args, "--spec", str(SPEC), "--ledger", str(ledger), "--out-json", str(out_json), "--out-md", str(out_md)])
    record = json.loads(out_json.read_text(encoding="utf-8")) if out_json.is_file() else {}
    md = out_md.read_text(encoding="utf-8") if out_md.is_file() else ""
    return code, record, md


def _tokens_only(value) -> bool:
    import re

    if isinstance(value, str):
        return re.fullmatch(TOKEN, value) is not None
    if isinstance(value, dict):
        return all(_tokens_only(k) and _tokens_only(v) for k, v in value.items())
    if isinstance(value, list):
        return all(_tokens_only(v) for v in value)
    return True


def test_without_a_ledger_line_status_pending_owner_stays_pending_owner(tmp_path):
    code, record, md = _decide(tmp_path, "--status", "pending_owner")
    assert code == 0
    assert record["status"] == "pending_owner"
    assert (record["gate"], record["record"], record["ship_check"]) == ("not_run", "not_run", "not_run")
    assert record["shipped_defaults_changed"] is False and record["spec_sha256"] == SPEC_SHA
    assert record["owner_signature"] == ""
    assert "Owner signature" in md
    assert _tokens_only(record)


def test_owner_declined_without_evidence(tmp_path):
    _, record, _ = _decide(tmp_path, "--status", "owner_declined")
    assert record["status"] == "owner_declined"


def test_no_evidence_and_a_ledger_line_for_the_spec_gives_not_recorded_fit_incomplete(tmp_path):
    _, record, _ = _decide(tmp_path, "--status", "pending_owner", ledger_lines=1)
    assert record["status"] == "not_recorded"
    assert record["reasons"] == ["fit_incomplete"]
    assert record["gate"] == "void"


def _evidence(tmp_path: Path, fit: dict) -> Path:
    sub = tmp_path / "gate"
    sub.mkdir()
    run_gate(sub, fit)
    return sub / "evidence.json"


def test_void_evidence_is_not_recorded_with_its_false_codes(tmp_path):
    ev = _evidence(tmp_path, _set(passing_fit(), "facts.gate_decided", 2))
    _, record, _ = _decide(tmp_path, "--status", "pending_owner", "--evidence", str(ev))
    assert record["status"] == "not_recorded" and record["gate"] == "void"
    assert record["reasons"] == ["rerank_gate_off"]


def test_failed_evidence_is_not_recorded_with_its_false_expressions(tmp_path):
    ev = _evidence(tmp_path, _set(passing_fit(), "served_text_only.dev.correct_refusal_rate", 0.4))
    _, record, _ = _decide(tmp_path, "--evidence", str(ev))
    assert record["status"] == "not_recorded" and record["gate"] == "failed"
    assert record["reasons"] == ["G5B"]


def _floor_status(tmp_path: Path, value: float | None, translated: float | None = None) -> Path:
    status = {
        "schema_version": 1,
        "switch": "off",
        "serving": {"id": "openai-3-small-1536", "model": "fake-embed-small", "dims": 1536, "status": "active"},
        "profiles": [
            {
                "id": "openai-3-small-1536", "model": "fake-embed-small", "dims": 1536, "status": "active", "storage": "legacy_column",
                "context_threshold": 0.65, "context_threshold_translated": None,
                "context_threshold_calibrated": value, "context_threshold_translated_calibrated": translated,
                "calibration_id": HEX if value is not None else None, "recorded_at": None, "recorded_by": None,
                "has_previous": False, "fitted_on": None, "gate_spec_sha256": None,
            }
        ],
        "chunking_profiles": None,
        "chunking_changed": "unknown",
    }
    path = tmp_path / "floor-status.json"
    path.write_text(json.dumps(status), encoding="utf-8")
    return path


def test_passed_evidence_is_recorded_only_when_the_floor_status_shows_its_values(tmp_path):
    ev = _evidence(tmp_path, passing_fit())
    _, record, _ = _decide(tmp_path, "--status", "owner_declined", "--evidence", str(ev))
    assert record["status"] == "pending_owner" and record["gate"] == "passed" and record["record"] == "not_run"
    _, record, _ = _decide(tmp_path, "--evidence", str(ev), "--floor-status", str(_floor_status(tmp_path, 0.41)))
    assert record["status"] == "pending_owner" and record["record"] == "not_run"
    _, record, md = _decide(tmp_path, "--evidence", str(ev), "--floor-status", str(_floor_status(tmp_path, 0.42)))
    assert record["status"] == "recorded" and record["record"] == "recorded" and record["calibration_id"] == HEX
    assert record["measured"]["text_threshold"] == 0.42
    assert record["shipped_defaults_changed"] is False
    assert _tokens_only(record)
    assert "no default" in md.lower()


def test_ship_check_file_is_read(tmp_path):
    ev = _evidence(tmp_path, passing_fit())
    ship = tmp_path / "ship.json"
    ship.write_text(json.dumps({"passed": False, "reasons": ["x"]}), encoding="utf-8")
    _, record, _ = _decide(tmp_path, "--evidence", str(ev), "--ship-check", str(ship))
    assert record["ship_check"] == "failed"
