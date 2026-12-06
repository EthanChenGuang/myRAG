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


def validity_codes(fit: ProductionFloorFit, spec: FloorGateSpec, spec_sha: str) -> dict[str, bool]:
    codes = {
        "live_run": fit.source == "live",
        "real_population": fit.population == "real",
    }
    return {code: codes.get(code, False) for code in spec.validity}


# ---------------------------------------------------------------- evidence


def _rates_json(model: BaseModel) -> dict:
    return model.model_dump(mode="json")


def build_evidence(fit: ProductionFloorFit, spec: FloorGateSpec, spec_sha: str, *, created_at: str) -> SimilarityFloorEvidence:
    validity = validity_codes(fit, spec, spec_sha)
    served = fit.served_text_only
    cells: list[dict] = []
    translated_status = "not_applicable"
    draft: dict[str, Any] = {
        "text": _rates_json(fit.text),
        "translated": None,
        "served": _rates_json(served),
        "cells": cells,
    }
    expressions = {key: fn(draft) for key, fn in EXPRESSIONS.items() if key in spec.expressions}
    text_calibrated = fit.text.status == "calibrated" and fit.text.threshold is not None
    status = fit.text.status if not text_calibrated else ("calibrated" if expressions.get("G3", False) else "uncalibrated")
    values = None
    if status == "calibrated":
        values = {"context_threshold_calibrated": fit.text.threshold, "context_threshold_translated_calibrated": None}
    cap = spec.pins.strict_false_answer_cap
    strict = "met" if served.dev.false_answer_rate <= cap and served.holdout.false_answer_rate <= cap else "not_met"
    passed = all(validity.values()) and all(expressions.values())
    payload = {
        "schema_version": 1,
        "kind": "similarity_floor",
        "source": fit.source,
        "population": fit.population,
        "status": status,
        "profile": fit.profile.model_dump(mode="json"),
        "values": values,
        "text": draft["text"],
        "translated": None,
        "translated_status": translated_status,
        "served": draft["served"],
        "cells": cells,
        "xlg03_gap": "insufficient_n",
        "strict_cap_report": strict,
        "gate": {
            "spec_sha256": spec_sha,
            "spec_version": spec.spec_version,
            "passed": passed,
            "validity": validity,
            "expressions": expressions,
            "translated_expressions": None,
        },
        "fitted_on": fit.fitted_on.model_dump(mode="json"),
        "run": fit.run.model_dump(mode="json"),
        "test_split": fit.test_split.model_dump(mode="json"),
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


def evaluate(result: Path, spec_path: Path, out: Path) -> int:
    spec, spec_sha = load_spec(spec_path)
    fit = _load_fit(result)
    evidence = build_evidence(fit, spec, spec_sha, created_at=_now())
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


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="rag_eval.floor_gate", description="D-34 similarity floor gate (plan 04-50)")
    commands = parser.add_subparsers(dest="command", required=True)
    cmd = commands.add_parser("evaluate", help="judge a floor-only fit by the pre-registered spec and write SimilarityFloorEvidence")
    cmd.add_argument("--result", required=True, type=Path)
    cmd.add_argument("--spec", type=Path, default=SPEC_PATH)
    cmd.add_argument("--out", required=True, type=Path)
    try:
        args = parser.parse_args(argv)
    except SystemExit as exc:
        return EXIT_USAGE if exc.code not in (0, None) else EXIT_PASS
    try:
        if args.command == "evaluate":
            return evaluate(resolve_cli_path(args.result), resolve_cli_path(args.spec), resolve_cli_path(args.out))
    except FloorSpecError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_SPEC
    except FloorGateError as exc:
        print(f"error: {exc}", file=sys.stderr)
        return EXIT_USAGE
    return EXIT_USAGE


if __name__ == "__main__":
    raise SystemExit(main())
