"""D-34 similarity floor gate (plan 04-50): judges a floor-only fit by the pre-registered spec and writes SimilarityFloorEvidence.

Ids, hashes, counts, rates and codes only. Exit codes: 0 passed, 10 an expression false, 11 a validity code false (void),
12 the spec or the registration does not verify, 2 usage error.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from typing import Any, Callable

from pydantic import BaseModel, ConfigDict, ValidationError
from rag_sidecar.contracts.floor_evidence import SimilarityFloorEvidence

from rag_eval.calibrate.refusal import ProductionFloorFit
from rag_eval.paths import REPO_ROOT, resolve_cli_path

EXIT_PASS = 0
EXIT_USAGE = 2
EXIT_EXPRESSION = 10
EXIT_VOID = 11
EXIT_SPEC = 12

SPEC_PATH = REPO_ROOT / "eval" / "config" / "similarity-floor-gate.json"


class FloorGateError(RuntimeError):
    """A usage error (exit 2)."""


class FloorSpecError(RuntimeError):
    """The spec or the registration does not verify (exit 12)."""


class _Minimums(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    answerable: int
    no_answer: int


class FloorGatePins(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    target_false_refusal: float
    dev_minimums: _Minimums
    holdout_minimums: _Minimums
    noise_floor: float
    incumbent_default: float
    completeness_max_missing_share: float
    min_items: int
    provenances: list[str]
    review_status: str
    cell_minimum_answerable: int
    g5b_min_correct_refusal: float
    strict_false_answer_cap: float
    xlg03_gap_max: float


class FloorGateSpec(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    schema_version: int
    spec_version: int
    registered_for: str
    pins: FloorGatePins
    validity: list[str]
    expressions: dict[str, str]
    translated_expressions: dict[str, str]
    bound_note: str
    restart_rule: str


def spec_sha256_of(raw: Any) -> str:
    """sha256 of the spec's canonical JSON (sorted keys, compact separators)."""
    return hashlib.sha256(json.dumps(raw, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode("utf-8")).hexdigest()


def load_spec(path: Path) -> tuple[FloorGateSpec, str]:
    try:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
        spec = FloorGateSpec.model_validate(raw)
    except (OSError, ValueError, ValidationError) as exc:
        raise FloorSpecError(f"{path} is not a valid floor gate spec: {type(exc).__name__}") from exc
    return spec, spec_sha256_of(raw)


# ---------------------------------------------------------------- jq semantics for the registered expressions


def _rank(value: Any) -> tuple:
    """jq's total order for the values the expressions read: null < false < true < numbers < strings < arrays < objects."""
    if value is None:
        return (0,)
    if value is False:
        return (1,)
    if value is True:
        return (2,)
    if isinstance(value, (int, float)):
        return (3, float(value))
    if isinstance(value, str):
        return (4, value)
    if isinstance(value, list):
        return (5,)
    return (6,)


def _lt(a: Any, b: Any) -> bool:
    return _rank(a) < _rank(b)


def _le(a: Any, b: Any) -> bool:
    return _rank(a) <= _rank(b)


def _gt(a: Any, b: Any) -> bool:
    return _rank(a) > _rank(b)


def _ge(a: Any, b: Any) -> bool:
    return _rank(a) >= _rank(b)


def _add(*values: Any) -> Any:
    """jq `+`: null is the identity."""
    total: Any = None
    for value in values:
        if value is None:
            continue
        total = value if total is None else total + value
    return total


def _get(doc: Any, *path: str) -> Any:
    for key in path:
        if not isinstance(doc, dict):
            return None
        doc = doc.get(key)
    return doc


def _basis_g1(e: dict, block: str) -> bool:
    return _get(e, block, "status") == "calibrated" and _gt(_get(e, block, "threshold"), 0) and _lt(_get(e, block, "threshold"), 1)


def _basis_g2(e: dict, block: str) -> bool:
    return _le(_get(e, block, "dev", "false_refusal_rate"), _get(e, block, "target_false_refusal"))


def _basis_g3(e: dict, block: str) -> bool:
    return (
        _ge(_get(e, block, "holdout", "answerable_count"), 6)
        and _ge(_get(e, block, "holdout", "no_answer_count"), 3)
        and _le(_get(e, block, "holdout", "false_refusal_rate"), _get(e, block, "holdout_pass_limit"))
    )


def g1(e: dict) -> bool:
    """`.text.status == "calibrated" and .text.threshold > 0 and .text.threshold < 1`"""
    return _basis_g1(e, "text")


def g2(e: dict) -> bool:
    """`.text.dev.false_refusal_rate <= .text.target_false_refusal`"""
    return _basis_g2(e, "text")


def g3(e: dict) -> bool:
    """`.text.holdout.answerable_count >= 6 and .text.holdout.no_answer_count >= 3 and .text.holdout.false_refusal_rate <= .text.holdout_pass_limit`"""
    return _basis_g3(e, "text")


def g4(e: dict) -> bool:
    """`.served.dev.false_refusal_rate <= .served.incumbent_dev.false_refusal_rate and .served.holdout.false_refusal_rate <= .served.incumbent_holdout.false_refusal_rate`"""
    return _le(_get(e, "served", "dev", "false_refusal_rate"), _get(e, "served", "incumbent_dev", "false_refusal_rate")) and _le(
        _get(e, "served", "holdout", "false_refusal_rate"), _get(e, "served", "incumbent_holdout", "false_refusal_rate")
    )


def g5a(e: dict) -> bool:
    """`(.served.dev.false_refusal_rate + .served.dev.false_answer_rate) <= (.served.incumbent_dev.false_refusal_rate + .served.incumbent_dev.false_answer_rate) and (.served.holdout.false_refusal_rate + .served.holdout.false_answer_rate) <= (.served.incumbent_holdout.false_refusal_rate + .served.incumbent_holdout.false_answer_rate + 0.02)`"""

    def both(*path: str) -> Any:
        return _add(_get(e, "served", *path, "false_refusal_rate"), _get(e, "served", *path, "false_answer_rate"))

    holdout_limit = _add(
        _get(e, "served", "incumbent_holdout", "false_refusal_rate"), _get(e, "served", "incumbent_holdout", "false_answer_rate"), 0.02
    )
    return _le(both("dev"), both("incumbent_dev")) and _le(both("holdout"), holdout_limit)


def g5b(e: dict) -> bool:
    """`.served.dev.correct_refusal_rate >= 0.5`"""
    return _ge(_get(e, "served", "dev", "correct_refusal_rate"), 0.5)


def g6(e: dict) -> bool:
    """`[.cells[] | select(.gated) | .false_refusal_rate <= .incumbent_false_refusal_rate] | all`"""
    cells = e.get("cells") or []
    return all(_le(c.get("false_refusal_rate"), c.get("incumbent_false_refusal_rate")) for c in cells if c.get("gated") not in (None, False))


def gt1(e: dict) -> bool:
    """`.translated.status == "calibrated" and .translated.threshold > 0 and .translated.threshold < 1`"""
    return _basis_g1(e, "translated")


def gt2(e: dict) -> bool:
    """`.translated.dev.false_refusal_rate <= .translated.target_false_refusal`"""
    return _basis_g2(e, "translated")


def gt3(e: dict) -> bool:
    """`.translated.holdout.answerable_count >= 6 and .translated.holdout.no_answer_count >= 3 and .translated.holdout.false_refusal_rate <= .translated.holdout_pass_limit`"""
    return _basis_g3(e, "translated")


def gt4(e: dict) -> bool:
    """`.translated.dev.false_refusal_rate <= .translated.incumbent_dev.false_refusal_rate and .translated.holdout.false_refusal_rate <= .translated.incumbent_holdout.false_refusal_rate`"""
    return _le(_get(e, "translated", "dev", "false_refusal_rate"), _get(e, "translated", "incumbent_dev", "false_refusal_rate")) and _le(
        _get(e, "translated", "holdout", "false_refusal_rate"), _get(e, "translated", "incumbent_holdout", "false_refusal_rate")
    )


EXPRESSIONS: dict[str, Callable[[dict], bool]] = {"G1": g1, "G2": g2, "G3": g3, "G4": g4, "G5A": g5a, "G5B": g5b, "G6": g6}
TRANSLATED_EXPRESSIONS: dict[str, Callable[[dict], bool]] = {"GT1": gt1, "GT2": gt2, "GT3": gt3, "GT4": gt4}


# ---------------------------------------------------------------- validity

HOLDOUT_CONFIG_NAME = "04-similarity-floor.holdout"
SHARE_EPSILON = 1e-12


def _share(part: int, whole: int) -> float:
    return part / whole if whole else 1.0


def _ledger_lines(ledger: Path, spec_sha: str) -> list[Any]:
    from rag_eval.regression import read_ledger

    return [line for line in read_ledger(ledger) if line.plan_sha256 == spec_sha and line.config_name == HOLDOUT_CONFIG_NAME]


def validity_codes(fit: ProductionFloorFit, spec: FloorGateSpec, spec_sha: str, ledger: Path) -> dict[str, bool]:
    pins = spec.pins
    counts = fit.population_counts
    facts = fit.facts
    limit = pins.completeness_max_missing_share + SHARE_EPSILON
    lines = _ledger_lines(ledger, spec_sha)
    inputs = fit.inputs
    codes = {
        "live_run": fit.source == "live",
        "real_population": fit.population == "real"
        and counts.violations == 0
        and sorted(inputs.provenances or []) == sorted(pins.provenances)
        and inputs.review_status == pins.review_status,
        "min_items": counts.counted >= pins.min_items,
        "dev_minimums": fit.text.dev.answerable_count >= pins.dev_minimums.answerable
        and fit.text.dev.no_answer_count >= pins.dev_minimums.no_answer,
        "holdout_minimums": fit.text.holdout.answerable_count >= pins.holdout_minimums.answerable
        and fit.text.holdout.no_answer_count >= pins.holdout_minimums.no_answer,
        "pipeline_v2": facts.pipelines == ["v2"],
        "similarity_floor": bool(facts.refusal_floors) and all(value in ("", "similarity") for value in facts.refusal_floors),
        "rerank_gate_off": facts.gate_decided == 0,
        "one_effective_config": facts.config_hash_count == 1,
        "profile_verified": fit.profile_verified,
        "basis_verified": fit.basis_verified,
        "completeness": counts.expected_dev > 0
        and counts.expected_test > 0
        and _share(counts.missing_dev, counts.expected_dev) <= limit
        and _share(counts.missing_test, counts.expected_test) <= limit
        and _share(fit.run.edge_errors, fit.run.item_count) <= limit,
        "single_use": fit.test_split.evaluations == 1
        and fit.test_split.ledger_run_id is not None
        and len(lines) == 1
        and lines[0].run_id == fit.test_split.ledger_run_id,
        "multi_tenant_judgment": fit.fitted_on.deployment_mode == "single-tenant"
        or fit.fitted_on.multi_tenant_judgment == "owner_accepted_deployment_wide",
        "spec_inputs_match": fit.spec_sha256 == spec_sha
        and inputs.target_false_refusal == pins.target_false_refusal
        and inputs.dev_minimums == pins.dev_minimums.model_dump()
        and inputs.holdout_minimums == pins.holdout_minimums.model_dump()
        and inputs.noise_floor == pins.noise_floor
        and inputs.incumbent_default == pins.incumbent_default
        and inputs.cell_minimum_answerable == pins.cell_minimum_answerable,
    }
    return {code: codes.get(code, False) for code in spec.validity}


# ---------------------------------------------------------------- evidence


def _json(model: BaseModel | None) -> Any:
    return None if model is None else model.model_dump(mode="json")


def _xlg03(cells: list[dict], gap_max: float) -> str:
    def cell(key: str) -> dict | None:
        return next((c for c in cells if c["dimension"] == "pairing" and c["key"] == key and c["split"] == "dev"), None)

    same, cross = cell("same"), cell("cross")
    if same is None or cross is None or not (same["gated"] and cross["gated"]):
        return "insufficient_n"
    return "met" if cross["false_refusal_rate"] - same["false_refusal_rate"] <= gap_max + SHARE_EPSILON else "not_met"


def build_evidence(fit: ProductionFloorFit, spec: FloorGateSpec, spec_sha: str, *, ledger: Path, created_at: str) -> SimilarityFloorEvidence:
    validity = validity_codes(fit, spec, spec_sha, ledger)
    text = _json(fit.text)
    translated = _json(fit.translated)
    probe: dict[str, Any] = {"text": text, "translated": translated}
    text_ok = fit.text.status == "calibrated" and fit.text.threshold is not None and g3(probe)
    status = "calibrated" if text_ok else (fit.text.status if fit.text.status != "calibrated" else "uncalibrated")

    translated_expressions: dict[str, bool] | None = None
    translated_status = "not_applicable"
    if fit.translated is not None:
        translated_expressions = {key: fn(probe) for key, fn in TRANSLATED_EXPRESSIONS.items() if key in spec.translated_expressions}
        if fit.translated.status == "insufficient_data":
            translated_status = "insufficient_data"
        elif status == "calibrated" and all(translated_expressions.values()):
            translated_status = "recorded"
        else:
            translated_status = "gate_failed"
    both = translated_status == "recorded"
    served = _json(fit.served_both if both else fit.served_text_only)
    cells = [_json(c) for c in (fit.cells_both if both else fit.cells_text_only)]
    draft = {"text": text, "translated": translated, "served": served, "cells": cells}
    expressions = {key: fn(draft) for key, fn in EXPRESSIONS.items() if key in spec.expressions}

    values = None
    if status == "calibrated":
        values = {
            "context_threshold_calibrated": fit.text.threshold,
            "context_threshold_translated_calibrated": fit.translated.threshold if both and fit.translated is not None else None,
        }
    cap = spec.pins.strict_false_answer_cap
    strict = "met" if served["dev"]["false_answer_rate"] <= cap and served["holdout"]["false_answer_rate"] <= cap else "not_met"
    passed = all(validity.values()) and all(expressions.values())
    payload = {
        "schema_version": 1,
        "kind": "similarity_floor",
        "source": fit.source,
        "population": fit.population,
        "status": status,
        "profile": _json(fit.profile),
        "values": values,
        "text": text,
        "translated": translated,
        "translated_status": translated_status,
        "served": served,
        "cells": cells,
        "xlg03_gap": _xlg03(cells, spec.pins.xlg03_gap_max),
        "strict_cap_report": strict,
        "gate": {
            "spec_sha256": spec_sha,
            "spec_version": spec.spec_version,
            "passed": passed,
            "validity": validity,
            "expressions": expressions,
            "translated_expressions": translated_expressions,
        },
        "fitted_on": _json(fit.fitted_on),
        "run": _json(fit.run),
        "test_split": _json(fit.test_split),
        "created_at": created_at,
    }
    return SimilarityFloorEvidence.model_validate(payload)


def outcome_code(evidence: SimilarityFloorEvidence) -> int:
    if not all(evidence.gate.validity.values()):
        return EXIT_VOID
    if not all(evidence.gate.expressions.values()):
        return EXIT_EXPRESSION
    return EXIT_PASS


def _stable_json(payload: Any) -> str:
    return json.dumps(payload, sort_keys=True, indent=2, ensure_ascii=False) + "\n"


def _load_fit(path: Path) -> ProductionFloorFit:
    try:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise FloorGateError(f"result {path} is unreadable: {type(exc).__name__}") from exc
    block = raw.get("production_floor") if isinstance(raw, dict) else None
    if block is None:
        raise FloorGateError(f"result {path} has no production_floor block (run calibrate refusal --floor-only)")
    try:
        return ProductionFloorFit.model_validate(block)
    except ValidationError as exc:
        raise FloorGateError(f"result {path} holds an invalid production_floor block ({exc.error_count()} errors)") from exc


def _now() -> str:
    from datetime import datetime, timezone

    return datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")


def evaluate(result: Path, spec_path: Path, out: Path, ledger: Path | None = None) -> int:
    from rag_eval.regression import LEDGER_PATH

    spec, spec_sha = load_spec(spec_path)
    fit = _load_fit(result)
    evidence = build_evidence(fit, spec, spec_sha, ledger=Path(ledger) if ledger else LEDGER_PATH, created_at=_now())
    out = Path(out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(_stable_json(evidence.model_dump(mode="json")), encoding="utf-8")
    code = outcome_code(evidence)
    false_validity = sorted(k for k, v in evidence.gate.validity.items() if not v)
    false_expressions = sorted(k for k, v in evidence.gate.expressions.items() if not v)
    verdict = {EXIT_PASS: "passed", EXIT_EXPRESSION: "failed", EXIT_VOID: "void"}[code]
    print(
        f"[Floor Gate] {verdict} source={evidence.source} status={evidence.status} text_threshold={evidence.text.threshold} "
        f"translated_status={evidence.translated_status} dev_answerable={evidence.text.dev.answerable_count} "
        f"dev_no_answer={evidence.text.dev.no_answer_count} served_dev_false_refusal={evidence.served.dev.false_refusal_rate:.4f} "
        f"served_dev_false_answer={evidence.served.dev.false_answer_rate:.4f} "
        f"validity_false={','.join(false_validity) or 'none'} expressions_false={','.join(false_expressions) or 'none'}"
    )
    return code


# ---------------------------------------------------------------- registration check

REGISTRATION_LINE = "04-50 gate spec: sha256="
REGISTRATION_PATH = REPO_ROOT / "eval" / "decisions" / "04-similarity-floor-prereg.md"
RECORD_JSON = REPO_ROOT / "eval" / "decisions" / "04-similarity-floor.json"
RECORD_MD = REPO_ROOT / "eval" / "decisions" / "04-similarity-floor.md"


def verify_spec(spec_path: Path, registration: Path) -> int:
    spec, spec_sha = load_spec(spec_path)
    try:
        text = Path(registration).read_text(encoding="utf-8")
    except OSError as exc:
        raise FloorSpecError(f"registration {registration} is unreadable") from exc
    missing: list[str] = []
    if f"{REGISTRATION_LINE}{spec_sha}" not in text.splitlines() and f"{REGISTRATION_LINE}{spec_sha}" not in text:
        missing.append("sha256_line")
    for group, strings in (("expressions", spec.expressions), ("translated_expressions", spec.translated_expressions)):
        missing += [f"{group}.{key}" for key, value in strings.items() if value not in text]
    missing += [key for key in ("bound_note", "restart_rule") if getattr(spec, key) not in text]
    if missing:
        print(f"[Floor Gate] verify-spec failed spec_sha256={spec_sha} missing={','.join(missing)}")
        return EXIT_SPEC
    print(f"[Floor Gate] verify-spec ok spec_sha256={spec_sha}")
    return EXIT_PASS


# ---------------------------------------------------------------- decision record


def _ship_check(path: Path | None) -> str:
    if path is None:
        return "not_run"
    try:
        raw = json.loads(Path(path).read_text(encoding="utf-8"))
    except (OSError, ValueError) as exc:
        raise FloorGateError(f"ship check {path} is unreadable") from exc
    return "passed" if isinstance(raw, dict) and raw.get("passed") is True else "failed"


def _recorded_id(evidence: SimilarityFloorEvidence, status_path: Path | None) -> str | None:
    """The calibration id when the floor-status file shows the evidence's values on the serving profile, else None."""
    if status_path is None or evidence.values is None:
        return None
    from rag_sidecar.contracts.floor_evidence import SimilarityFloorStatus

    try:
        status = SimilarityFloorStatus.model_validate_json(Path(status_path).read_text(encoding="utf-8"))
    except (OSError, ValueError, ValidationError) as exc:
        raise FloorGateError(f"floor status {status_path} is invalid") from exc
    if status.serving is None or status.serving.id != evidence.profile.id:
        return None
    row = next((p for p in status.profiles if p.id == status.serving.id), None)
    if row is None or row.calibration_id is None:
        return None
    if row.context_threshold_calibrated != evidence.values.context_threshold_calibrated:
        return None
    if row.context_threshold_translated_calibrated != evidence.values.context_threshold_translated_calibrated:
        return None
    return row.calibration_id


def _measured(evidence: SimilarityFloorEvidence) -> dict[str, Any]:
    return {
        "source": evidence.source,
        "fit_status": evidence.status,
        "text_threshold": evidence.text.threshold,
        "translated_threshold": evidence.translated.threshold if evidence.translated is not None else None,
        "translated_status": evidence.translated_status,
        "text": evidence.text.model_dump(mode="json"),
        "served": evidence.served.model_dump(mode="json"),
        "cells": [c.model_dump(mode="json") for c in evidence.cells],
        "xlg03_gap": evidence.xlg03_gap,
        "strict_cap_report": evidence.strict_cap_report,
        "run_id": evidence.run.run_id,
        "item_count": evidence.run.item_count,
    }


def build_decision(
    *,
    status_arg: str | None,
    evidence_path: Path | None,
    floor_status: Path | None,
    ship_check: Path | None,
    spec_path: Path,
    ledger: Path,
) -> dict[str, Any]:
    spec, spec_sha = load_spec(spec_path)
    record: dict[str, Any] = {
        "schema_version": 1,
        "kind": "similarity_floor_decision",
        "plan": "04-50",
        "registered_for": spec.registered_for,
        "spec_sha256": spec_sha,
        "status": "pending_owner",
        "gate": "not_run",
        "reasons": [],
        "record": "not_run",
        "calibration_id": None,
        "ship_check": _ship_check(ship_check),
        "measured": None,
        "shipped_defaults_changed": False,
        "deployment_settings_changed": False,
        "owner_signature": "",
    }
    if evidence_path is None:
        if _ledger_lines(ledger, spec_sha):
            record.update(status="not_recorded", gate="void", reasons=["fit_incomplete"])
        else:
            record["status"] = status_arg or "pending_owner"
        return record
    try:
        evidence = SimilarityFloorEvidence.model_validate_json(Path(evidence_path).read_text(encoding="utf-8"))
    except (OSError, ValueError, ValidationError) as exc:
        raise FloorGateError(f"evidence {evidence_path} is not valid SimilarityFloorEvidence") from exc
    if evidence.gate.spec_sha256 != spec_sha:
        raise FloorGateError("the evidence was judged under another spec")
    record["measured"] = _measured(evidence)
    false_validity = sorted(k for k, v in evidence.gate.validity.items() if not v)
    false_expressions = sorted(k for k, v in evidence.gate.expressions.items() if not v)
    if false_validity:
        record.update(status="not_recorded", gate="void", reasons=false_validity)
    elif false_expressions:
        record.update(status="not_recorded", gate="failed", reasons=false_expressions)
    else:
        record["gate"] = "passed"
        calibration_id = _recorded_id(evidence, floor_status)
        if calibration_id is not None:
            record.update(status="recorded", record="recorded", calibration_id=calibration_id)
        else:
            record["status"] = "pending_owner"
    return record


def _num(value: Any) -> str:
    return "none" if value is None else (f"{value:.4f}" if isinstance(value, float) else str(value))


def render_decision(record: dict[str, Any]) -> str:
    lines = [
        "# Calibrated similarity floor decision (D-34)",
        "",
        f"Status: **{record['status']}**. Written by `python -m rag_eval.floor_gate decision`; never edited by hand.",
        "",
        "| Item | Value |",
        "| --- | --- |",
        f"| Gate spec sha256 | `{record['spec_sha256']}` |",
        f"| Registered for | plan {record['registered_for']} |",
        f"| Gate | {record['gate']} |",
        f"| Reasons | {', '.join(record['reasons']) or 'none'} |",
        f"| Record | {record['record']} |",
        f"| Calibration id | {record['calibration_id'] or 'none'} |",
        f"| Ship check | {record['ship_check']} |",
        "",
    ]
    measured = record.get("measured")
    if measured:
        lines += [
            "## Measured",
            "",
            "| Item | Value |",
            "| --- | --- |",
            f"| Source | {measured['source']} |",
            f"| Fit status | {measured['fit_status']} |",
            f"| Text threshold | {_num(measured['text_threshold'])} |",
            f"| Translated threshold | {_num(measured['translated_threshold'])} ({measured['translated_status']}) |",
            f"| Served dev false refusal / false answer | {_num(measured['served']['dev']['false_refusal_rate'])} / {_num(measured['served']['dev']['false_answer_rate'])} |",
            f"| Served holdout false refusal / false answer | {_num(measured['served']['holdout']['false_refusal_rate'])} / {_num(measured['served']['holdout']['false_answer_rate'])} |",
            f"| XLG-03 gap | {measured['xlg03_gap']} |",
            f"| Strict 0.05 false-answer cap (report only) | {measured['strict_cap_report']} |",
            "",
        ]
    else:
        lines += ["No measurement exists for this spec.", ""]
    lines += [
        "No default and no deployment setting changed: `shipped_defaults_changed` and `deployment_settings_changed` are false. "
        "A recorded value serves only with `RAG_REFUSAL_FLOOR_CALIBRATED=true` in a deployment, after a passing `rag_eval.ship_check`.",
        "",
        "Owner signature: ____________________ Date: __________",
        "",
    ]
    return "\n".join(lines)


def decision(
    *,
    status_arg: str | None,
    evidence_path: Path | None,
    floor_status: Path | None,
    ship_check: Path | None,
    spec_path: Path,
    ledger: Path,
    out_json: Path,
    out_md: Path,
) -> int:
    record = build_decision(
        status_arg=status_arg, evidence_path=evidence_path, floor_status=floor_status, ship_check=ship_check, spec_path=spec_path, ledger=ledger
    )
    for path, text in ((out_json, _stable_json(record)), (out_md, render_decision(record))):
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(text, encoding="utf-8")
    print(f"[Floor Gate] decision status={record['status']} gate={record['gate']} record={record['record']} ship_check={record['ship_check']}")
    return EXIT_PASS


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.floor_gate", description="D-34 similarity floor gate (plan 04-50)")
    commands = parser.add_subparsers(dest="command", required=True)
    cmd = commands.add_parser("evaluate", help="judge a floor-only fit by the pre-registered spec and write SimilarityFloorEvidence")
    cmd.add_argument("--result", required=True, type=Path)
    cmd.add_argument("--spec", type=Path, default=SPEC_PATH)
    cmd.add_argument("--out", required=True, type=Path)
    cmd.add_argument("--ledger", type=Path, default=None, help="test-split ledger (default eval/decisions/test-split-ledger.jsonl)")
    cmd = commands.add_parser("verify-spec", help="check the spec sha256 line and every registered string in the registration")
    cmd.add_argument("--spec", type=Path, default=SPEC_PATH)
    cmd.add_argument("--registration", type=Path, default=REGISTRATION_PATH)
    cmd = commands.add_parser("decision", help="write the decision record (JSON and Markdown); the status is derived, never typed")
    cmd.add_argument("--status", choices=("pending_owner", "owner_declined"), default=None, help="ignored when --evidence is given")
    cmd.add_argument("--evidence", type=Path, default=None)
    cmd.add_argument("--floor-status", type=Path, default=None)
    cmd.add_argument("--ship-check", type=Path, default=None)
    cmd.add_argument("--spec", type=Path, default=SPEC_PATH)
    cmd.add_argument("--ledger", type=Path, default=None)
    cmd.add_argument("--out-json", type=Path, default=RECORD_JSON)
    cmd.add_argument("--out-md", type=Path, default=RECORD_MD)
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return EXIT_USAGE if exc.code not in (0, None) else EXIT_PASS
    try:
        if args.command == "evaluate":
            return evaluate(
                resolve_cli_path(args.result),
                resolve_cli_path(args.spec),
                resolve_cli_path(args.out),
                resolve_cli_path(args.ledger) if args.ledger else None,
            )
        if args.command == "verify-spec":
            return verify_spec(resolve_cli_path(args.spec), resolve_cli_path(args.registration))
        if args.command == "decision":
            from rag_eval.regression import LEDGER_PATH

            if not args.status and not args.evidence:
                raise FloorGateError("decision needs --status or --evidence")
            if (args.floor_status or args.ship_check) and not args.evidence:
                raise FloorGateError("--floor-status and --ship-check need --evidence")
            return decision(
                status_arg=args.status,
                evidence_path=resolve_cli_path(args.evidence) if args.evidence else None,
                floor_status=resolve_cli_path(args.floor_status) if args.floor_status else None,
                ship_check=resolve_cli_path(args.ship_check) if args.ship_check else None,
                spec_path=resolve_cli_path(args.spec),
                ledger=resolve_cli_path(args.ledger) if args.ledger else LEDGER_PATH,
                out_json=resolve_cli_path(args.out_json),
                out_md=resolve_cli_path(args.out_md),
            )
    except FloorSpecError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_SPEC
    except FloorGateError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    return EXIT_USAGE


if __name__ == "__main__":
    raise SystemExit(main())
